import {
  and,
  asc,
  desc,
  eq,
  ilike,
  isNotNull,
  or,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@db/client";
import { user } from "@db/schema/auth";
import { publishedSampleWebsites, sampleWebsites } from "@db/schema/samples";
import {
  SAMPLE_WEBSITE_VISIBILITIES,
  type SampleWebsiteDraftRow,
  type SampleWebsiteDraftValues,
  type SampleWebsiteListItem,
  type SampleWebsiteStatusVariant,
  type SampleWebsiteVisibility,
} from "./samples.types";
import { isSampleWebsiteVisibility } from "./schemas";

type SamplesSelectClient = Pick<typeof db, "select">;

export type SampleWebsiteVisibilityFilter = SampleWebsiteVisibility | "all" | "public";

interface SampleWebsiteListOptions {
  visibility?: SampleWebsiteVisibilityFilter | null;
  search?: string | null;
  industry?: string | null;
  limit?: number;
  page?: number;
  dbClient?: SamplesSelectClient;
}

export interface SampleWebsiteListPage {
  items: SampleWebsiteListItem[];
  page: number;
  pageSize: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

interface SampleWebsiteDetailOptions {
  id: string;
  dbClient?: SamplesSelectClient;
}

type SampleWebsiteListRow = SampleWebsiteDraftRow & {
  updatedByEmail: string | null;
  updatedByName: string | null;
  publishedByEmail: string | null;
  publishedByName: string | null;
};

const updatedByUser = alias(user, "sample_website_updated_by_user");
const publishedByUser = alias(user, "sample_website_published_by_user");

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function getDateLabel(date: Date | null, fallback: string) {
  return date ? dateTimeFormatter.format(date) : fallback;
}

function normalizeOptionalText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeFilterText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeVisibility(value: string): SampleWebsiteVisibility {
  return isSampleWebsiteVisibility(value) ? value : "draft";
}

export function getDefaultSampleWebsiteValues(): SampleWebsiteDraftValues {
  return {
    name: "",
    industry: "",
    priceFrom: "",
    shortDescription: "",
    thumbnailRef: "",
    desktopImageRef: "",
    mobileImageRef: "",
    demoHref: "",
    quoteCtaLabel: "Nhan bao gia",
    quoteCtaHref: "/lien-he",
    visibility: "draft",
    displayOrder: 0,
  };
}

export function getVisibilityPresentation(
  visibility: string,
): { label: string; variant: SampleWebsiteStatusVariant } {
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
  row: SampleWebsiteDraftRow,
): { label: string; variant: SampleWebsiteStatusVariant } {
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

function getMediaSummary(row: SampleWebsiteDraftRow) {
  const count = [
    row.thumbnailRef,
    row.desktopImageRef,
    row.mobileImageRef,
  ].filter((value) => normalizeOptionalText(value).length > 0).length;

  return `${count}/3 media refs`;
}

function toSampleWebsiteListItem(row: SampleWebsiteListRow): SampleWebsiteListItem {
  const visibility = normalizeVisibility(row.visibility);
  const status = getVisibilityPresentation(visibility);
  const lifecycle = getLifecyclePresentation({ ...row, visibility });

  return {
    id: row.id,
    name: normalizeOptionalText(row.name),
    industry: normalizeOptionalText(row.industry),
    priceFrom: normalizeOptionalText(row.priceFrom),
    shortDescription: normalizeOptionalText(row.shortDescription),
    thumbnailRef: normalizeOptionalText(row.thumbnailRef),
    desktopImageRef: normalizeOptionalText(row.desktopImageRef),
    mobileImageRef: normalizeOptionalText(row.mobileImageRef),
    demoHref: normalizeOptionalText(row.demoHref),
    quoteCtaLabel: normalizeOptionalText(row.quoteCtaLabel),
    quoteCtaHref: normalizeOptionalText(row.quoteCtaHref),
    visibility,
    displayOrder: row.displayOrder,
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: lifecycle.label,
    lifecycleVariant: lifecycle.variant,
    mediaSummary: getMediaSummary(row),
    updatedAt: row.updatedAt,
    updatedAtLabel: getDateLabel(row.updatedAt, "Chua cap nhat"),
    updatedByUserId: row.updatedByUserId,
    updatedByEmail: normalizeOptionalText(row.updatedByEmail) || null,
    updatedByName: normalizeOptionalText(row.updatedByName) || null,
    publishedAt: row.publishedAt,
    publishedAtLabel: getDateLabel(row.publishedAt, "Chua publish"),
    publishedByUserId: row.publishedByUserId,
    publishedByEmail: normalizeOptionalText(row.publishedByEmail) || null,
    publishedByName: normalizeOptionalText(row.publishedByName) || null,
  };
}

function selectSampleRows(dbClient: SamplesSelectClient) {
  return dbClient
    .select({
      id: sampleWebsites.id,
      name: sampleWebsites.name,
      industry: sampleWebsites.industry,
      priceFrom: sampleWebsites.priceFrom,
      shortDescription: sampleWebsites.shortDescription,
      thumbnailRef: sampleWebsites.thumbnailRef,
      desktopImageRef: sampleWebsites.desktopImageRef,
      mobileImageRef: sampleWebsites.mobileImageRef,
      demoHref: sampleWebsites.demoHref,
      quoteCtaLabel: sampleWebsites.quoteCtaLabel,
      quoteCtaHref: sampleWebsites.quoteCtaHref,
      visibility: sampleWebsites.visibility,
      displayOrder: sampleWebsites.displayOrder,
      updatedByUserId: sampleWebsites.updatedByUserId,
      publishedByUserId: sampleWebsites.publishedByUserId,
      createdAt: sampleWebsites.createdAt,
      updatedAt: sampleWebsites.updatedAt,
      publishedAt: sampleWebsites.publishedAt,
      updatedByEmail: updatedByUser.email,
      updatedByName: updatedByUser.name,
      publishedByEmail: publishedByUser.email,
      publishedByName: publishedByUser.name,
    })
    .from(sampleWebsites)
    .leftJoin(updatedByUser, eq(sampleWebsites.updatedByUserId, updatedByUser.id))
    .leftJoin(
      publishedByUser,
      eq(sampleWebsites.publishedByUserId, publishedByUser.id),
    );
}

export function getSampleWebsiteVisibilityFilter(
  value: string | null,
): SampleWebsiteVisibilityFilter {
  if (!value || value === "all") {
    return "all";
  }

  if (value === "public") {
    return "public";
  }

  return (SAMPLE_WEBSITE_VISIBILITIES as readonly string[]).includes(value)
    ? (value as SampleWebsiteVisibility)
    : "all";
}

export async function getSampleWebsiteAdminList({
  visibility,
  search,
  industry,
  limit = 25,
  page = 1,
  dbClient = db,
}: SampleWebsiteListOptions = {}): Promise<SampleWebsiteListItem[]> {
  return (await getSampleWebsiteAdminListPage({
    visibility,
    search,
    industry,
    limit,
    page,
    dbClient,
  })).items;
}

function normalizePage(value: number) {
  return Number.isFinite(value) ? Math.max(1, Math.trunc(value)) : 1;
}

function normalizeLimit(value: number) {
  return Number.isFinite(value) ? Math.min(5000, Math.max(1, Math.trunc(value))) : 25;
}

function getSampleWebsiteListConditions(
  filter: SampleWebsiteVisibilityFilter,
  search: string | null | undefined,
  industry: string | null | undefined,
) {
  const conditions: SQL<unknown>[] = [];
  const normalizedSearch = normalizeFilterText(search);
  const normalizedIndustry = normalizeFilterText(industry);

  if (filter === "public") {
    conditions.push(eq(publishedSampleWebsites.visibility, "visible"));
    conditions.push(isNotNull(publishedSampleWebsites.publishedAt));
  } else if (filter !== "all") {
    conditions.push(eq(sampleWebsites.visibility, filter));
  }

  if (normalizedIndustry) {
    conditions.push(eq(sampleWebsites.industry, normalizedIndustry));
  }

  if (normalizedSearch) {
    const searchPattern = `%${normalizedSearch}%`;
    const searchCondition = or(
      ilike(sampleWebsites.name, searchPattern),
      ilike(sampleWebsites.industry, searchPattern),
      ilike(sampleWebsites.priceFrom, searchPattern),
      ilike(sampleWebsites.shortDescription, searchPattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  return conditions;
}

export async function getSampleWebsiteAdminListPage({
  visibility,
  search,
  industry,
  limit = 25,
  page = 1,
  dbClient = db,
}: SampleWebsiteListOptions = {}): Promise<SampleWebsiteListPage> {
  const filter = visibility ?? "all";
  const currentPage = normalizePage(page);
  const pageSize = normalizeLimit(limit);
  const offset = (currentPage - 1) * pageSize;
  const baseQuery = selectSampleRows(dbClient);
  const order = [
    asc(sampleWebsites.displayOrder),
    desc(sampleWebsites.updatedAt),
  ];
  const conditions = getSampleWebsiteListConditions(filter, search, industry);
  const rows = (filter === "public"
    ? await baseQuery
        .innerJoin(
          publishedSampleWebsites,
          eq(publishedSampleWebsites.id, sampleWebsites.id),
        )
        .where(and(...conditions)!)
        .orderBy(...order)
        .limit(pageSize + 1)
        .offset(offset)
    : conditions.length > 0
      ? await baseQuery
          .where(and(...conditions)!)
          .orderBy(...order)
          .limit(pageSize + 1)
          .offset(offset)
      : await baseQuery.orderBy(...order).limit(pageSize + 1).offset(offset)) as SampleWebsiteListRow[];

  if (rows.length === 0 && currentPage > 1) {
    return getSampleWebsiteAdminListPage({
      visibility,
      search,
      industry,
      limit: pageSize,
      page: 1,
      dbClient,
    });
  }

  return {
    items: rows.slice(0, pageSize).map(toSampleWebsiteListItem),
    page: currentPage,
    pageSize,
    hasNextPage: rows.length > pageSize,
    hasPreviousPage: currentPage > 1,
  };
}

export async function getSampleWebsiteIndustryOptions({
  dbClient = db,
}: { dbClient?: SamplesSelectClient } = {}) {
  const rows = (await dbClient
    .select({
      industry: sampleWebsites.industry,
    })
    .from(sampleWebsites)
    .orderBy(asc(sampleWebsites.industry))) as { industry: string | null }[];

  return Array.from(
    new Set(
      rows
        .map((row) => normalizeOptionalText(row.industry))
        .filter(Boolean),
    ),
  ).sort((left, right) => left.localeCompare(right, "vi"));
}

export async function getSampleWebsiteDraftById({
  id,
  dbClient = db,
}: SampleWebsiteDetailOptions): Promise<SampleWebsiteListItem | null> {
  const [row] = (await selectSampleRows(dbClient)
    .where(eq(sampleWebsites.id, id))
    .limit(1)) as SampleWebsiteListRow[];

  return row ? toSampleWebsiteListItem(row) : null;
}
