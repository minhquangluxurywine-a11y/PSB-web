import { asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@db/client";
import { user } from "@db/schema/auth";
import { faqPagePlacements, faqs } from "@db/schema/faqs";
import type {
  FaqDraftJoinRow,
  FaqDraftValues,
  FaqListItem,
  FaqPageSlug,
  FaqStatusVariant,
  FaqVisibility,
} from "./faqs.types";
import { isFaqPageSlug, isFaqVisibility } from "./schemas";

type FaqsSelectClient = Pick<typeof db, "select">;

const updatedByUser = alias(user, "faq_updated_by_user");
const publishedByUser = alias(user, "faq_published_by_user");

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function getDateLabel(date: Date | null, fallback: string) {
  return date ? dateTimeFormatter.format(date) : fallback;
}

function normalizeVisibility(value: string): FaqVisibility {
  return isFaqVisibility(value) ? value : "draft";
}

function getUniqueSupportedPageSlugs(rows: FaqDraftJoinRow[]): FaqPageSlug[] {
  const pageSlugs = rows.flatMap((row) =>
    row.pageSlug && isFaqPageSlug(row.pageSlug) ? [row.pageSlug] : [],
  );

  return [...new Set(pageSlugs)];
}

export function getDefaultFaqValues(): FaqDraftValues {
  return {
    question: "",
    answer: "",
    visibility: "draft",
    displayOrder: 0,
    pageSlugs: ["home"],
  };
}

export function getFaqVisibilityPresentation(
  visibility: string,
): { label: string; variant: FaqStatusVariant } {
  switch (visibility) {
    case "visible":
      return { label: "Hien thi", variant: "success" };
    case "hidden":
      return { label: "An", variant: "warning" };
    case "archived":
      return { label: "Luu tru", variant: "neutral" };
    case "draft":
    default:
      return { label: "Nhap", variant: "info" };
  }
}

function getLifecyclePresentation(
  row: FaqDraftJoinRow,
): { label: string; variant: FaqStatusVariant } {
  if (!row.publishedAt) {
    return { label: "Chua publish", variant: "warning" };
  }

  if (row.updatedAt > row.publishedAt) {
    return { label: "Co thay doi nhap", variant: "warning" };
  }

  if (row.visibility === "hidden") {
    return { label: "An cong khai", variant: "warning" };
  }

  if (row.visibility === "archived") {
    return { label: "Da luu tru", variant: "neutral" };
  }

  return { label: "Cong khai", variant: "success" };
}

function getPageSummary(pageSlugs: readonly string[]) {
  return pageSlugs.length > 0 ? pageSlugs.join(", ") : "Chua chon trang";
}

function selectFaqJoinRows(dbClient: FaqsSelectClient) {
  return dbClient
    .select({
      id: faqs.id,
      question: faqs.question,
      answer: faqs.answer,
      visibility: faqs.visibility,
      displayOrder: faqs.displayOrder,
      updatedByUserId: faqs.updatedByUserId,
      publishedByUserId: faqs.publishedByUserId,
      createdAt: faqs.createdAt,
      updatedAt: faqs.updatedAt,
      publishedAt: faqs.publishedAt,
      updatedByEmail: updatedByUser.email,
      updatedByName: updatedByUser.name,
      publishedByEmail: publishedByUser.email,
      publishedByName: publishedByUser.name,
      pageSlug: faqPagePlacements.pageSlug,
    })
    .from(faqs)
    .leftJoin(updatedByUser, eq(faqs.updatedByUserId, updatedByUser.id))
    .leftJoin(publishedByUser, eq(faqs.publishedByUserId, publishedByUser.id))
    .leftJoin(faqPagePlacements, eq(faqs.id, faqPagePlacements.faqId));
}

function toFaqListItem(rows: FaqDraftJoinRow[]): FaqListItem | null {
  const row = rows[0];

  if (!row) {
    return null;
  }

  const visibility = normalizeVisibility(row.visibility);
  const status = getFaqVisibilityPresentation(visibility);
  const lifecycle = getLifecyclePresentation({ ...row, visibility });
  const pageSlugs = getUniqueSupportedPageSlugs(rows);

  return {
    id: row.id,
    question: row.question,
    answer: row.answer,
    visibility,
    displayOrder: row.displayOrder,
    pageSlugs,
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: lifecycle.label,
    lifecycleVariant: lifecycle.variant,
    pageSummary: getPageSummary(pageSlugs),
    updatedAt: row.updatedAt,
    updatedAtLabel: getDateLabel(row.updatedAt, "Chua cap nhat"),
    updatedByUserId: row.updatedByUserId,
    updatedByEmail: row.updatedByEmail,
    updatedByName: row.updatedByName,
    publishedAt: row.publishedAt,
    publishedAtLabel: getDateLabel(row.publishedAt, "Chua publish"),
    publishedByUserId: row.publishedByUserId,
    publishedByEmail: row.publishedByEmail,
    publishedByName: row.publishedByName,
  };
}

function groupFaqRows(rows: FaqDraftJoinRow[]) {
  const grouped = new Map<string, FaqDraftJoinRow[]>();

  for (const row of rows) {
    grouped.set(row.id, [...(grouped.get(row.id) ?? []), row]);
  }

  return [...grouped.values()];
}

export async function getFaqAdminList({
  dbClient = db,
}: { dbClient?: FaqsSelectClient } = {}): Promise<FaqListItem[]> {
  const rows = (await selectFaqJoinRows(dbClient)
    .orderBy(
      asc(faqs.displayOrder),
      desc(faqs.updatedAt),
      asc(faqs.id),
      asc(faqPagePlacements.pageSlug),
    )) as FaqDraftJoinRow[];

  return groupFaqRows(rows).flatMap((group) => {
    const item = toFaqListItem(group);

    return item ? [item] : [];
  });
}

export async function getFaqDraftById({
  id,
  dbClient = db,
}: {
  id: string;
  dbClient?: FaqsSelectClient;
}): Promise<FaqListItem | null> {
  const rows = (await selectFaqJoinRows(dbClient)
    .where(eq(faqs.id, id))
    .orderBy(asc(faqPagePlacements.pageSlug))) as FaqDraftJoinRow[];

  return toFaqListItem(rows);
}
