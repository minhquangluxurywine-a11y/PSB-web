import { asc, eq } from "drizzle-orm";

import { db } from "@db/client";
import {
  publishedFaqPagePlacements,
  publishedFaqPageSnapshots,
  publishedFaqs,
} from "@db/schema/faqs";
import type {
  FaqPageSlug,
  PublishedFaqJoinRow,
  PublishedFaqsForPageModel,
  PublicFaq,
} from "./faqs.types";

type FaqsSelectClient = Pick<typeof db, "select">;

interface PublishedFaqsForPageOptions {
  dbClient?: FaqsSelectClient;
}

function normalizeText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function toPublicFaq(row: PublishedFaqJoinRow): PublicFaq {
  return {
    question: normalizeText(row.question),
    answer: normalizeText(row.answer),
  };
}

function isVisiblePublicFaq(row: PublishedFaqJoinRow) {
  return (
    row.visibility === "visible" &&
    Boolean(normalizeText(row.question)) &&
    Boolean(normalizeText(row.answer))
  );
}

function comparePublishedFaqRows(
  left: PublishedFaqJoinRow,
  right: PublishedFaqJoinRow,
) {
  return (
    left.displayOrder - right.displayOrder ||
    normalizeText(left.question).localeCompare(normalizeText(right.question), "vi") ||
    left.id.localeCompare(right.id)
  );
}

function selectPublishedFaqRows(dbClient: FaqsSelectClient) {
  return dbClient
    .select({
      id: publishedFaqs.id,
      question: publishedFaqs.question,
      answer: publishedFaqs.answer,
      visibility: publishedFaqs.visibility,
      displayOrder: publishedFaqs.displayOrder,
      publishedByUserId: publishedFaqs.publishedByUserId,
      createdAt: publishedFaqs.createdAt,
      updatedAt: publishedFaqs.updatedAt,
      publishedAt: publishedFaqs.publishedAt,
      pageSlug: publishedFaqPagePlacements.pageSlug,
    })
    .from(publishedFaqs)
    .innerJoin(
      publishedFaqPagePlacements,
      eq(publishedFaqs.id, publishedFaqPagePlacements.faqId),
    );
}

function selectPublishedFaqPageSnapshot(dbClient: FaqsSelectClient) {
  return dbClient
    .select({
      pageSlug: publishedFaqPageSnapshots.pageSlug,
    })
    .from(publishedFaqPageSnapshots);
}

export async function getPublishedFaqsForPage(
  pageSlug: FaqPageSlug,
  options: PublishedFaqsForPageOptions = {},
): Promise<PublishedFaqsForPageModel> {
  const dbClient = options.dbClient ?? db;
  let rows: PublishedFaqJoinRow[];

  try {
    rows = (await selectPublishedFaqRows(dbClient)
      .where(eq(publishedFaqPagePlacements.pageSlug, pageSlug))
      .orderBy(
        asc(publishedFaqs.displayOrder),
        asc(publishedFaqs.question),
        asc(publishedFaqs.id),
      )) as PublishedFaqJoinRow[];
  } catch (error) {
    if (!options.dbClient) {
      return { source: "fallback", items: [] };
    }

    throw error;
  }

  const pageRows = rows.filter((row) => row.pageSlug === pageSlug);

  if (pageRows.length === 0) {
    let snapshotRows: { pageSlug: string }[];

    try {
      snapshotRows = (await selectPublishedFaqPageSnapshot(dbClient)
        .where(eq(publishedFaqPageSnapshots.pageSlug, pageSlug))
        .limit(1)) as { pageSlug: string }[];
    } catch (error) {
      if (!options.dbClient) {
        return { source: "fallback", items: [] };
      }

      throw error;
    }

    if (snapshotRows.length === 0) {
      return { source: "fallback", items: [] };
    }

    return { source: "published", items: [] };
  }

  return {
    source: "published",
    items: pageRows
      .filter(isVisiblePublicFaq)
      .sort(comparePublishedFaqRows)
      .map(toPublicFaq),
  };
}
