import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  lte,
  or,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@db/client";
import { user } from "@db/schema/auth";
import {
  knowledgeArticles,
  knowledgeCategories,
  publishedKnowledgeArticles,
} from "@db/schema/knowledge";
import {
  KNOWLEDGE_ARTICLE_STATUSES,
  KNOWLEDGE_CATEGORY_VISIBILITIES,
  type KnowledgeFeaturedArticleAdminModel,
  type KnowledgeFeaturedArticleOption,
  type KnowledgeFeaturedArticleSlotValues,
  type KnowledgeArticleDraftRow,
  type KnowledgeArticleDraftValues,
  type KnowledgeArticleListItem,
  type KnowledgeArticleStatus,
  type KnowledgeArticleStatusVariant,
  type KnowledgeCategoryListItem,
  type KnowledgeCategoryOption,
  type KnowledgeCategoryRow,
  type KnowledgeCategoryStatusVariant,
  type KnowledgeCategoryValues,
  type KnowledgeCategoryVisibility,
} from "./knowledge.types";
import {
  isKnowledgeArticleStatus,
  isKnowledgeCategoryVisibility,
} from "./schemas";

type KnowledgeSelectClient = Pick<typeof db, "select">;

export type KnowledgeCategoryVisibilityFilter =
  | KnowledgeCategoryVisibility
  | "all";

export type KnowledgeArticleStatusFilter = KnowledgeArticleStatus | "all";

interface KnowledgeCategoryListOptions {
  visibility?: KnowledgeCategoryVisibilityFilter | null;
  search?: string | null;
  dbClient?: KnowledgeSelectClient;
}

interface KnowledgeCategoryDetailOptions {
  id: string;
  dbClient?: KnowledgeSelectClient;
}

interface KnowledgeCategoryOptionOptions {
  includeArchived?: boolean;
  dbClient?: KnowledgeSelectClient;
}

interface KnowledgeArticleListOptions {
  status?: KnowledgeArticleStatusFilter | null;
  categoryId?: string | null;
  search?: string | null;
  limit?: number;
  page?: number;
  dbClient?: KnowledgeSelectClient;
}

interface KnowledgeArticleDetailOptions {
  id: string;
  dbClient?: KnowledgeSelectClient;
}

interface KnowledgeFeaturedArticleAdminOptions {
  dbClient?: KnowledgeSelectClient;
  now?: Date;
}

export interface KnowledgeArticleListPage {
  items: KnowledgeArticleListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

type KnowledgeArticleListRow = KnowledgeArticleDraftRow & {
  categoryName: string | null;
  categorySlug: string | null;
  categoryVisibility: string | null;
  updatedByEmail: string | null;
  updatedByName: string | null;
  publishedByEmail: string | null;
  publishedByName: string | null;
};

type PublishedKnowledgeArticleAdminRow = {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  status: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  publishedAt: Date;
  updatedAt: Date;
  categoryName: string | null;
  categorySlug: string | null;
  categoryVisibility: string | null;
};

const articleUpdatedByUser = alias(user, "knowledge_article_updated_by_user");
const articlePublishedByUser = alias(user, "knowledge_article_published_by_user");

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function normalizeOptionalText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeSearch(value: string | null | undefined) {
  return normalizeOptionalText(value).toLocaleLowerCase("vi-VN");
}

function normalizeVisibility(value: string): KnowledgeCategoryVisibility {
  return isKnowledgeCategoryVisibility(value) ? value : "visible";
}

function normalizeArticleStatus(value: string): KnowledgeArticleStatus {
  return isKnowledgeArticleStatus(value) ? value : "draft";
}

export function getDefaultKnowledgeCategoryValues(): KnowledgeCategoryValues {
  return {
    name: "",
    slug: "",
    visibility: "visible",
    displayOrder: 0,
  };
}

export function getDefaultKnowledgeArticleDraftValues(): KnowledgeArticleDraftValues {
  return {
    title: "",
    slug: "",
    categoryId: "",
    excerpt: "",
    content: "",
    featuredImageRef: "",
    seoTitle: "",
    metaDescription: "",
    status: "draft",
  };
}

export function getKnowledgeCategoryVisibilityFilter(
  value: string | null,
): KnowledgeCategoryVisibilityFilter {
  if (!value || value === "all") {
    return "all";
  }

  return (KNOWLEDGE_CATEGORY_VISIBILITIES as readonly string[]).includes(value)
    ? (value as KnowledgeCategoryVisibility)
    : "all";
}

export function getKnowledgeArticleStatusFilter(
  value: string | null,
): KnowledgeArticleStatusFilter {
  if (!value || value === "all") {
    return "all";
  }

  return (KNOWLEDGE_ARTICLE_STATUSES as readonly string[]).includes(value)
    ? (value as KnowledgeArticleStatus)
    : "all";
}

export function getKnowledgeCategoryStatusPresentation(
  visibility: string,
): { label: string; variant: KnowledgeCategoryStatusVariant } {
  switch (visibility) {
    case "visible":
      return { label: "Visible", variant: "success" };
    case "hidden":
      return { label: "Hidden", variant: "warning" };
    case "archived":
      return { label: "Archived", variant: "neutral" };
    default:
      return { label: "Visible", variant: "success" };
  }
}

export function getKnowledgeArticleStatusPresentation(
  status: string,
): { label: string; variant: KnowledgeArticleStatusVariant } {
  switch (status) {
    case "published":
      return { label: "Công khai", variant: "success" };
    case "hidden":
      return { label: "Hidden", variant: "warning" };
    case "archived":
      return { label: "Archived", variant: "neutral" };
    case "draft":
    default:
      return { label: "Draft", variant: "info" };
  }
}

export function toKnowledgeCategoryListItem(
  row: KnowledgeCategoryRow,
): KnowledgeCategoryListItem {
  const visibility = normalizeVisibility(row.visibility);
  const status = getKnowledgeCategoryStatusPresentation(visibility);

  return {
    id: row.id,
    name: row.name,
    nameKey: row.nameKey,
    slug: row.slug,
    visibility,
    displayOrder: row.displayOrder,
    statusLabel: status.label,
    statusVariant: status.variant,
    updatedAt: row.updatedAt,
    updatedAtLabel: dateTimeFormatter.format(row.updatedAt),
    updatedByUserId: row.updatedByUserId,
  };
}

export function toKnowledgeArticleListItem(
  row: KnowledgeArticleListRow,
): KnowledgeArticleListItem {
  const status = normalizeArticleStatus(row.status);
  const presentation = getKnowledgeArticleStatusPresentation(status);

  return {
    id: row.id,
    title: normalizeOptionalText(row.title),
    slug: normalizeOptionalText(row.slug),
    categoryId: row.categoryId,
    categoryName: normalizeOptionalText(row.categoryName) || "Unknown category",
    categorySlug: normalizeOptionalText(row.categorySlug),
    categoryVisibility: normalizeVisibility(row.categoryVisibility ?? "visible"),
    excerpt: normalizeOptionalText(row.excerpt),
    content: normalizeOptionalText(row.content),
    featuredImageRef: normalizeOptionalText(row.featuredImageRef),
    seoTitle: normalizeOptionalText(row.seoTitle),
    metaDescription: normalizeOptionalText(row.metaDescription),
    status,
    statusLabel: presentation.label,
    statusVariant: presentation.variant,
    updatedAt: row.updatedAt,
    updatedAtLabel: dateTimeFormatter.format(row.updatedAt),
    updatedByUserId: row.updatedByUserId,
    updatedByEmail: normalizeOptionalText(row.updatedByEmail) || null,
    updatedByName: normalizeOptionalText(row.updatedByName) || null,
    publishedAt: row.publishedAt,
    publishedAtLabel: row.publishedAt
      ? dateTimeFormatter.format(row.publishedAt)
      : "Not published",
    publishedByUserId: row.publishedByUserId,
    publishedByEmail: normalizeOptionalText(row.publishedByEmail) || null,
    publishedByName: normalizeOptionalText(row.publishedByName) || null,
    editHref: `/admin/knowledge/${row.id}`,
  };
}

async function getKnowledgeCategoryRows(
  dbClient: KnowledgeSelectClient,
): Promise<KnowledgeCategoryRow[]> {
  return (await dbClient
    .select({
      id: knowledgeCategories.id,
      name: knowledgeCategories.name,
      nameKey: knowledgeCategories.nameKey,
      slug: knowledgeCategories.slug,
      visibility: knowledgeCategories.visibility,
      displayOrder: knowledgeCategories.displayOrder,
      updatedByUserId: knowledgeCategories.updatedByUserId,
      createdAt: knowledgeCategories.createdAt,
      updatedAt: knowledgeCategories.updatedAt,
    })
    .from(knowledgeCategories)
    .orderBy(
      asc(knowledgeCategories.displayOrder),
      asc(knowledgeCategories.name),
      asc(knowledgeCategories.id),
    )) as KnowledgeCategoryRow[];
}

function selectKnowledgeArticleRows(dbClient: KnowledgeSelectClient) {
  return dbClient
    .select({
      id: knowledgeArticles.id,
      title: knowledgeArticles.title,
      slug: knowledgeArticles.slug,
      categoryId: knowledgeArticles.categoryId,
      excerpt: knowledgeArticles.excerpt,
      content: knowledgeArticles.content,
      featuredImageRef: knowledgeArticles.featuredImageRef,
      seoTitle: knowledgeArticles.seoTitle,
      metaDescription: knowledgeArticles.metaDescription,
      status: knowledgeArticles.status,
      updatedByUserId: knowledgeArticles.updatedByUserId,
      publishedByUserId: knowledgeArticles.publishedByUserId,
      createdAt: knowledgeArticles.createdAt,
      updatedAt: knowledgeArticles.updatedAt,
      publishedAt: knowledgeArticles.publishedAt,
      categoryName: knowledgeCategories.name,
      categorySlug: knowledgeCategories.slug,
      categoryVisibility: knowledgeCategories.visibility,
      updatedByEmail: articleUpdatedByUser.email,
      updatedByName: articleUpdatedByUser.name,
      publishedByEmail: articlePublishedByUser.email,
      publishedByName: articlePublishedByUser.name,
    })
    .from(knowledgeArticles)
    .leftJoin(knowledgeCategories, eq(knowledgeArticles.categoryId, knowledgeCategories.id))
    .leftJoin(
      articleUpdatedByUser,
      eq(knowledgeArticles.updatedByUserId, articleUpdatedByUser.id),
    )
    .leftJoin(
      articlePublishedByUser,
      eq(knowledgeArticles.publishedByUserId, articlePublishedByUser.id),
    );
}

function selectKnowledgeArticleCountRows(dbClient: KnowledgeSelectClient) {
  return dbClient
    .select({
      value: count(),
    })
    .from(knowledgeArticles)
    .leftJoin(knowledgeCategories, eq(knowledgeArticles.categoryId, knowledgeCategories.id));
}

function selectPublishedKnowledgeArticleAdminRows(dbClient: KnowledgeSelectClient) {
  return dbClient
    .select({
      id: publishedKnowledgeArticles.id,
      title: publishedKnowledgeArticles.title,
      slug: publishedKnowledgeArticles.slug,
      categoryId: publishedKnowledgeArticles.categoryId,
      status: publishedKnowledgeArticles.status,
      isFeatured: publishedKnowledgeArticles.isFeatured,
      featuredOrder: publishedKnowledgeArticles.featuredOrder,
      publishedAt: publishedKnowledgeArticles.publishedAt,
      updatedAt: publishedKnowledgeArticles.updatedAt,
      categoryName: knowledgeCategories.name,
      categorySlug: knowledgeCategories.slug,
      categoryVisibility: knowledgeCategories.visibility,
    })
    .from(publishedKnowledgeArticles)
    .innerJoin(
      knowledgeCategories,
      eq(publishedKnowledgeArticles.categoryId, knowledgeCategories.id),
    );
}

function isFeaturedAdminPublicSafe(
  row: PublishedKnowledgeArticleAdminRow,
  now: Date,
) {
  return (
    row.status === "published" &&
    row.publishedAt instanceof Date &&
    row.publishedAt <= now &&
    row.categoryVisibility === "visible"
  );
}

function comparePublishedFeaturedRows(
  left: PublishedKnowledgeArticleAdminRow,
  right: PublishedKnowledgeArticleAdminRow,
) {
  if (left.isFeatured !== right.isFeatured) {
    return left.isFeatured ? -1 : 1;
  }

  const leftOrder = left.featuredOrder ?? Number.MAX_SAFE_INTEGER;
  const rightOrder = right.featuredOrder ?? Number.MAX_SAFE_INTEGER;

  if (leftOrder !== rightOrder) {
    return leftOrder - rightOrder;
  }

  const publishedDelta = right.publishedAt.getTime() - left.publishedAt.getTime();

  if (publishedDelta !== 0) {
    return publishedDelta;
  }

  const titleDelta = normalizeOptionalText(left.title).localeCompare(
    normalizeOptionalText(right.title),
    "vi-VN",
  );

  return titleDelta || left.id.localeCompare(right.id);
}

function toFeaturedArticleOption(
  row: PublishedKnowledgeArticleAdminRow,
  now: Date,
): KnowledgeFeaturedArticleOption {
  const isPublicSafe = isFeaturedAdminPublicSafe(row, now);
  const status = isPublicSafe
    ? { label: "Public-safe", variant: "success" as const }
    : { label: "Not public-safe", variant: "warning" as const };

  return {
    id: row.id,
    title: normalizeOptionalText(row.title) || "Untitled article",
    slug: normalizeOptionalText(row.slug),
    href: `/kien-thuc/${normalizeOptionalText(row.slug)}`,
    categoryName: normalizeOptionalText(row.categoryName) || "Unknown category",
    categorySlug: normalizeOptionalText(row.categorySlug),
    publishedAt: row.publishedAt,
    publishedAtLabel: dateTimeFormatter.format(row.publishedAt),
    isFeatured: row.isFeatured,
    featuredOrder: row.featuredOrder,
    isPublicSafe,
    statusLabel: status.label,
    statusVariant: status.variant,
  };
}

function getFeaturedArticleSlotValues(
  rows: PublishedKnowledgeArticleAdminRow[],
): KnowledgeFeaturedArticleSlotValues {
  const featuredRows = rows
    .filter((row) => row.isFeatured)
    .sort(comparePublishedFeaturedRows)
    .slice(0, 3);

  return {
    slot1ArticleId: featuredRows[0]?.id,
    slot2ArticleId: featuredRows[1]?.id,
    slot3ArticleId: featuredRows[2]?.id,
  };
}

function normalizePage(value: number) {
  return Number.isFinite(value) ? Math.max(1, Math.trunc(value)) : 1;
}

function normalizeLimit(value: number) {
  return Number.isFinite(value) ? Math.min(5000, Math.max(1, Math.trunc(value))) : 25;
}

function getKnowledgeArticleListConditions(
  status: KnowledgeArticleStatusFilter,
  categoryId: string | null | undefined,
  search: string | null | undefined,
) {
  const conditions: SQL<unknown>[] = [];
  const normalizedCategoryId = normalizeOptionalText(categoryId);
  const normalizedSearch = normalizeOptionalText(search);

  if (status !== "all") {
    conditions.push(eq(knowledgeArticles.status, status));
  }

  if (normalizedCategoryId) {
    conditions.push(eq(knowledgeArticles.categoryId, normalizedCategoryId));
  }

  if (normalizedSearch) {
    const searchPattern = `%${normalizedSearch}%`;
    const searchCondition = or(
      ilike(knowledgeArticles.title, searchPattern),
      ilike(knowledgeArticles.slug, searchPattern),
      ilike(knowledgeArticles.excerpt, searchPattern),
      ilike(knowledgeArticles.seoTitle, searchPattern),
      ilike(knowledgeArticles.metaDescription, searchPattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  return conditions;
}

function matchesSearch(row: KnowledgeCategoryRow, search: string) {
  if (!search) {
    return true;
  }

  return [row.name, row.slug, row.visibility].some((value) =>
    normalizeSearch(value).includes(search),
  );
}

export async function getKnowledgeCategoryAdminList({
  visibility,
  search,
  dbClient = db,
}: KnowledgeCategoryListOptions = {}): Promise<KnowledgeCategoryListItem[]> {
  const filter = visibility ?? "all";
  const normalizedSearch = normalizeSearch(search);
  const rows = await getKnowledgeCategoryRows(dbClient);

  return rows
    .filter((row) => filter === "all" || row.visibility === filter)
    .filter((row) => matchesSearch(row, normalizedSearch))
    .map(toKnowledgeCategoryListItem);
}

export async function getKnowledgeCategoryById({
  id,
  dbClient = db,
}: KnowledgeCategoryDetailOptions): Promise<KnowledgeCategoryListItem | null> {
  const rows = await getKnowledgeCategoryRows(dbClient);
  const row = rows.find((item) => item.id === id);

  return row ? toKnowledgeCategoryListItem(row) : null;
}

export async function getKnowledgeCategoryOptions({
  includeArchived = false,
  dbClient = db,
}: KnowledgeCategoryOptionOptions = {}): Promise<KnowledgeCategoryOption[]> {
  const rows = await getKnowledgeCategoryRows(dbClient);

  return rows
    .filter((row) => includeArchived || row.visibility !== "archived")
    .map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      visibility: normalizeVisibility(row.visibility),
    }));
}

export async function getFeaturedKnowledgeArticleAdminModel({
  dbClient = db,
  now = new Date(),
}: KnowledgeFeaturedArticleAdminOptions = {}): Promise<KnowledgeFeaturedArticleAdminModel> {
  const rows = ((await selectPublishedKnowledgeArticleAdminRows(dbClient)
    .where(or(
      eq(publishedKnowledgeArticles.isFeatured, true),
      and(
        eq(publishedKnowledgeArticles.status, "published"),
        isNotNull(publishedKnowledgeArticles.publishedAt),
        lte(publishedKnowledgeArticles.publishedAt, now),
        eq(knowledgeCategories.visibility, "visible"),
      ),
    )!)
    .orderBy(
      desc(publishedKnowledgeArticles.isFeatured),
      asc(publishedKnowledgeArticles.featuredOrder),
      desc(publishedKnowledgeArticles.publishedAt),
      asc(publishedKnowledgeArticles.title),
      asc(publishedKnowledgeArticles.id),
    )) as PublishedKnowledgeArticleAdminRow[])
    .sort(comparePublishedFeaturedRows);
  const options = rows.map((row) => toFeaturedArticleOption(row, now));
  const unsafeFeatured = options.filter(
    (option) => option.isFeatured && !option.isPublicSafe,
  );

  return {
    values: getFeaturedArticleSlotValues(rows),
    options,
    unsafeFeatured,
    featuredCount: options.filter((option) => option.isFeatured).length,
    featuredLimit: 3,
  };
}

export async function getKnowledgeArticleAdminListPage({
  status,
  categoryId,
  search,
  limit = 25,
  page = 1,
  dbClient = db,
}: KnowledgeArticleListOptions = {}): Promise<KnowledgeArticleListPage> {
  const filter = status ?? "all";
  const currentPage = normalizePage(page);
  const pageSize = normalizeLimit(limit);
  const offset = (currentPage - 1) * pageSize;
  const conditions = getKnowledgeArticleListConditions(filter, categoryId, search);
  const order = [
    desc(knowledgeArticles.updatedAt),
    asc(knowledgeArticles.title),
    asc(knowledgeArticles.id),
  ];
  const baseQuery = selectKnowledgeArticleRows(dbClient);
  const rows = (conditions.length > 0
    ? await baseQuery
        .where(and(...conditions)!)
        .orderBy(...order)
        .limit(pageSize + 1)
        .offset(offset)
    : await baseQuery
        .orderBy(...order)
        .limit(pageSize + 1)
        .offset(offset)) as KnowledgeArticleListRow[];

  if (rows.length === 0 && currentPage > 1) {
    return getKnowledgeArticleAdminListPage({
      status,
      categoryId,
      search,
      limit: pageSize,
      page: 1,
      dbClient,
    });
  }

  const countRows = (conditions.length > 0
    ? await selectKnowledgeArticleCountRows(dbClient)
        .where(and(...conditions)!)
        .limit(1)
        .offset(0)
    : await selectKnowledgeArticleCountRows(dbClient)
        .limit(1)
        .offset(0)) as { value: number | string | bigint }[];
  const parsedCount = Number(countRows[0]?.value);
  const totalCount = Number.isFinite(parsedCount)
    ? parsedCount
    : rows.slice(0, pageSize).length;

  return {
    items: rows.slice(0, pageSize).map(toKnowledgeArticleListItem),
    page: currentPage,
    pageSize,
    totalCount,
    hasNextPage: rows.length > pageSize,
    hasPreviousPage: currentPage > 1,
  };
}

export async function getKnowledgeArticleAdminList(
  options: KnowledgeArticleListOptions = {},
): Promise<KnowledgeArticleListItem[]> {
  return (await getKnowledgeArticleAdminListPage(options)).items;
}

export async function getKnowledgeArticleDraftById({
  id,
  dbClient = db,
}: KnowledgeArticleDetailOptions): Promise<KnowledgeArticleListItem | null> {
  const [row] = (await selectKnowledgeArticleRows(dbClient)
    .where(eq(knowledgeArticles.id, id))
    .limit(1)) as KnowledgeArticleListRow[];

  return row ? toKnowledgeArticleListItem(row) : null;
}
