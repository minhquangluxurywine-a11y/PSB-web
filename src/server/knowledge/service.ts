import { randomUUID } from "node:crypto";

import { and, eq, sql } from "drizzle-orm";

import { db } from "@db/client";
import {
  knowledgeArticles,
  knowledgeCategories,
  publishedKnowledgeArticles,
} from "@db/schema/knowledge";
import type { RecordRevisionInput } from "@server/revisions/revisions.types";
import { recordRevision } from "@server/revisions/service";
import {
  toKnowledgeArticleListItem,
  toKnowledgeCategoryListItem,
} from "./queries";
import type {
  ArchiveKnowledgeCategoryResult,
  KnowledgeArticleDraftRow,
  KnowledgeArticleDraftValues,
  KnowledgeArticleFieldErrors,
  KnowledgeArticleMutationOptions,
  KnowledgeArticlePublishBlocker,
  KnowledgeArticleRevisionSnapshot,
  KnowledgeArticleRevisionSnapshotPayload,
  KnowledgeFeaturedArticleFieldErrors,
  KnowledgeFeaturedArticleSlotValues,
  KnowledgeCategoryFieldErrors,
  KnowledgeCategoryMutationOptions,
  KnowledgeCategoryRow,
  KnowledgeCategoryValues,
  PublishedKnowledgeArticleRow,
  PublishKnowledgeArticleResult,
  SaveFeaturedKnowledgeArticlesResult,
  SaveKnowledgeArticleDraftResult,
  SaveKnowledgeCategoryResult,
} from "./knowledge.types";
import type {
  ArchiveKnowledgeCategoryInput,
  PublishKnowledgeArticleInput,
  SaveFeaturedKnowledgeArticlesInput,
  SaveKnowledgeArticleDraftInput,
  SaveKnowledgeCategoryInput,
} from "./schemas";
import {
  hasKnowledgeSlugText,
  isKnowledgeArticleImageReference,
  validateKnowledgeArticlePublishFields,
} from "./schemas";

type KnowledgeSelectClient = Pick<typeof db, "select">;
type KnowledgeInsertClient = Pick<typeof db, "insert">;
type KnowledgeUpdateClient = Pick<typeof db, "update">;
type KnowledgeWriteClient =
  & KnowledgeSelectClient
  & KnowledgeInsertClient
  & KnowledgeUpdateClient;

interface KnowledgeServiceOptions
  extends Omit<KnowledgeCategoryMutationOptions, "dbClient"> {
  dbClient?: KnowledgeWriteClient;
}

interface KnowledgeArticleServiceOptions
  extends Omit<KnowledgeArticleMutationOptions, "dbClient"> {
  dbClient?: KnowledgeWriteClient;
}

const saveFailureMessage = "Cannot save knowledge category right now.";
const archiveFailureMessage = "Cannot archive knowledge category right now.";
const articleSaveFailureMessage = "Cannot save knowledge article right now.";
const articlePublishFailureMessage = "Cannot publish knowledge article right now.";
const articlePublishBlockedMessage = "Check the highlighted article fields before publishing.";
const featuredSaveFailureMessage = "Cannot save featured knowledge articles right now.";
const featuredSaveBlockedMessage = "Check the featured article slots.";

async function withKnowledgeCategoryWrite<T>(
  operation: (database: KnowledgeWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('psb-knowledge-categories'))`,
    );

    return operation(tx);
  });
}

async function withKnowledgeArticleWrite<T>(
  operation: (database: KnowledgeWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('psb-knowledge-articles'))`,
    );

    return operation(tx);
  });
}

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeKnowledgeCategoryNameKey(value: string) {
  return normalizeName(value).toLocaleLowerCase("vi-VN");
}

export function normalizeKnowledgeCategorySlug(value: string) {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0111/g, "d")
    .replace(/\u0110/g, "d")
    .toLocaleLowerCase("vi-VN")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function normalizeVisibility(
  value: SaveKnowledgeCategoryInput["visibility"] | KnowledgeCategoryRow["visibility"],
): KnowledgeCategoryValues["visibility"] {
  return value === "hidden" || value === "archived" ? value : "visible";
}

function rowToValues(row: KnowledgeCategoryRow): KnowledgeCategoryValues {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    visibility: normalizeVisibility(row.visibility),
    displayOrder: row.displayOrder,
  };
}

function toValues(
  input: SaveKnowledgeCategoryInput,
  id = input.id,
): KnowledgeCategoryValues {
  return {
    id,
    name: normalizeName(input.name),
    slug: normalizeKnowledgeCategorySlug(input.slug || input.name),
    visibility: normalizeVisibility(input.visibility),
    displayOrder: input.displayOrder,
  };
}

async function getKnowledgeCategoryRows(
  database: KnowledgeSelectClient,
): Promise<KnowledgeCategoryRow[]> {
  return (await database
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
    .orderBy(knowledgeCategories.displayOrder)) as KnowledgeCategoryRow[];
}

function validateCategoryValues(
  rows: KnowledgeCategoryRow[],
  values: KnowledgeCategoryValues,
  nameKey: string,
) {
  const fieldErrors: KnowledgeCategoryFieldErrors = {};
  const id = values.id;

  if (!values.name) {
    fieldErrors.name = "Category name is required.";
  }

  if (!values.slug) {
    fieldErrors.slug = "Category slug is required.";
  }

  const duplicateName = rows.find(
    (row) => row.id !== id && row.nameKey === nameKey,
  );

  if (duplicateName) {
    fieldErrors.name = "Category name already exists.";
  }

  const duplicateSlug = rows.find(
    (row) => row.id !== id && row.slug === values.slug,
  );

  if (duplicateSlug) {
    fieldErrors.slug = "Category slug already exists.";
  }

  return Object.keys(fieldErrors).length > 0 ? fieldErrors : null;
}

export async function saveKnowledgeCategory(
  input: SaveKnowledgeCategoryInput,
  options: KnowledgeServiceOptions,
): Promise<SaveKnowledgeCategoryResult> {
  const values = toValues(input, input.id);
  const nameKey = normalizeKnowledgeCategoryNameKey(values.name);

  const saveCategory = async (
    database: KnowledgeWriteClient,
  ): Promise<SaveKnowledgeCategoryResult> => {
    const updatedAt = options.now ?? new Date();
    const rows = await getKnowledgeCategoryRows(database);
    const existingRow = input.id
      ? rows.find((row) => row.id === input.id) ?? null
      : null;

    if (input.id && !existingRow) {
      return {
        success: false,
        values,
        formError: "Knowledge category was not found.",
      };
    }

    const fieldErrors = validateCategoryValues(rows, values, nameKey) ?? {};

    if (values.visibility === "archived" && existingRow?.visibility !== "archived") {
      fieldErrors.visibility =
        "Use the archive action to archive this category.";
    }

    if (Object.keys(fieldErrors).length > 0) {
      return {
        success: false,
        values,
        fieldErrors,
        formError: "Check the highlighted category fields.",
      };
    }

    const id = input.id ?? randomUUID();
    const savedValues: KnowledgeCategoryValues = { ...values, id };

    if (input.id) {
      const updatedRows = (await database
        .update(knowledgeCategories)
        .set({
          name: values.name,
          nameKey,
          slug: values.slug,
          visibility: values.visibility,
          displayOrder: values.displayOrder,
          updatedByUserId: options.actorUserId,
          updatedAt,
        })
        .where(eq(knowledgeCategories.id, input.id))
        .returning({ id: knowledgeCategories.id })) as { id: string }[];

      if (updatedRows.length === 0) {
        return {
          success: false,
          values,
          formError: "Knowledge category was not found.",
        };
      }
    } else {
      await database
        .insert(knowledgeCategories)
        .values({
          id,
          name: values.name,
          nameKey,
          slug: values.slug,
          visibility: values.visibility,
          displayOrder: values.displayOrder,
          updatedByUserId: options.actorUserId,
          updatedAt,
        })
        .returning({ id: knowledgeCategories.id });
    }

    return {
      success: true,
      values: savedValues,
      item: toKnowledgeCategoryListItem({
        id,
        name: values.name,
        nameKey,
        slug: values.slug,
        visibility: values.visibility,
        displayOrder: values.displayOrder,
        updatedByUserId: options.actorUserId,
        createdAt: existingRow?.createdAt ?? updatedAt,
        updatedAt,
      }),
      message: "Knowledge category saved.",
    };
  };

  try {
    if (options.dbClient) {
      return await saveCategory(options.dbClient);
    }

    return await withKnowledgeCategoryWrite(saveCategory);
  } catch {
    return {
      success: false,
      values,
      formError: saveFailureMessage,
      retryable: true,
    };
  }
}

function normalizeText(value: string) {
  return value.trim();
}

function normalizeArticleDraftStatus(): KnowledgeArticleDraftValues["status"] {
  return "draft";
}

function toArticleValues(
  input: SaveKnowledgeArticleDraftInput,
  id = input.id,
): KnowledgeArticleDraftValues {
  return {
    id,
    title: normalizeName(input.title),
    slug: normalizeKnowledgeCategorySlug(input.slug),
    categoryId: normalizeText(input.categoryId),
    excerpt: normalizeText(input.excerpt),
    content: normalizeText(input.content),
    featuredImageRef: normalizeText(input.featuredImageRef),
    seoTitle: normalizeText(input.seoTitle),
    metaDescription: normalizeText(input.metaDescription),
    status: normalizeArticleDraftStatus(),
  };
}

function toSubmittedArticleValues(
  input: SaveKnowledgeArticleDraftInput,
  id = input.id,
): KnowledgeArticleDraftValues {
  return {
    id,
    title: input.title,
    slug: input.slug,
    categoryId: input.categoryId,
    excerpt: input.excerpt,
    content: input.content,
    featuredImageRef: input.featuredImageRef,
    seoTitle: input.seoTitle,
    metaDescription: input.metaDescription,
    status: normalizeArticleDraftStatus(),
  };
}

async function getKnowledgeArticleRows(
  database: KnowledgeSelectClient,
): Promise<KnowledgeArticleDraftRow[]> {
  return (await database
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
    })
    .from(knowledgeArticles)
    .orderBy(knowledgeArticles.updatedAt)) as KnowledgeArticleDraftRow[];
}

async function getPublishedKnowledgeArticleRows(
  database: KnowledgeSelectClient,
): Promise<PublishedKnowledgeArticleRow[]> {
  return (await database
    .select({
      id: publishedKnowledgeArticles.id,
      title: publishedKnowledgeArticles.title,
      slug: publishedKnowledgeArticles.slug,
      categoryId: publishedKnowledgeArticles.categoryId,
      excerpt: publishedKnowledgeArticles.excerpt,
      content: publishedKnowledgeArticles.content,
      featuredImageRef: publishedKnowledgeArticles.featuredImageRef,
      seoTitle: publishedKnowledgeArticles.seoTitle,
      metaDescription: publishedKnowledgeArticles.metaDescription,
      status: publishedKnowledgeArticles.status,
      isFeatured: publishedKnowledgeArticles.isFeatured,
      featuredOrder: publishedKnowledgeArticles.featuredOrder,
      publishedByUserId: publishedKnowledgeArticles.publishedByUserId,
      publishedAt: publishedKnowledgeArticles.publishedAt,
      updatedAt: publishedKnowledgeArticles.updatedAt,
    })
    .from(publishedKnowledgeArticles)
    .orderBy(publishedKnowledgeArticles.publishedAt)) as PublishedKnowledgeArticleRow[];
}

function toSnapshotDate(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function toArticleRevisionSnapshot(
  row: KnowledgeArticleDraftRow | null,
): KnowledgeArticleRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    categoryId: row.categoryId,
    excerpt: row.excerpt,
    content: row.content,
    featuredImageRef: row.featuredImageRef,
    seoTitle: row.seoTitle,
    metaDescription: row.metaDescription,
    status: row.status,
    updatedAt: toSnapshotDate(row.updatedAt),
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function toPublishedArticleRevisionSnapshot(
  row: PublishedKnowledgeArticleRow | null,
): KnowledgeArticleRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    categoryId: row.categoryId,
    excerpt: row.excerpt,
    content: row.content,
    featuredImageRef: row.featuredImageRef,
    seoTitle: row.seoTitle,
    metaDescription: row.metaDescription,
    status: row.status,
    isFeatured: row.isFeatured,
    featuredOrder: row.featuredOrder,
    publishedAt: toSnapshotDate(row.publishedAt),
    updatedAt: toSnapshotDate(row.updatedAt),
  };
}

function toArticleValuesRevisionSnapshot(
  values: KnowledgeArticleDraftValues,
  updatedAt: Date,
): KnowledgeArticleRevisionSnapshotPayload {
  return {
    id: values.id!,
    title: values.title,
    slug: values.slug,
    categoryId: values.categoryId,
    excerpt: values.excerpt,
    content: values.content,
    featuredImageRef: values.featuredImageRef,
    seoTitle: values.seoTitle,
    metaDescription: values.metaDescription,
    status: values.status,
    updatedAt: updatedAt.toISOString(),
  };
}

function toPublishedArticleValuesRevisionSnapshot(
  values: PublishedKnowledgeArticleRow,
): KnowledgeArticleRevisionSnapshotPayload {
  return {
    id: values.id,
    title: values.title,
    slug: values.slug,
    categoryId: values.categoryId,
    excerpt: values.excerpt,
    content: values.content,
    featuredImageRef: values.featuredImageRef,
    seoTitle: values.seoTitle,
    metaDescription: values.metaDescription,
    status: values.status,
    isFeatured: values.isFeatured,
    featuredOrder: values.featuredOrder,
    publishedAt: values.publishedAt.toISOString(),
    updatedAt: values.updatedAt.toISOString(),
  };
}

async function recordKnowledgeArticleRevision(
  database: KnowledgeInsertClient,
  input: RecordRevisionInput,
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>,
) {
  if (recordRevisionFn) {
    await recordRevisionFn(input);
  } else {
    await recordRevision(input, { dbClient: database });
  }
}

function getArticleEntityLabel(values: Pick<KnowledgeArticleDraftValues, "title" | "id">) {
  return values.title.trim() || values.id || "Untitled knowledge article";
}

function validateArticleValues(
  input: SaveKnowledgeArticleDraftInput,
  articleRows: KnowledgeArticleDraftRow[],
  categoryRows: KnowledgeCategoryRow[],
  values: KnowledgeArticleDraftValues,
) {
  const publishValidation = validateKnowledgeArticlePublishFields(values);
  const fieldErrors: KnowledgeArticleFieldErrors = publishValidation.success
    ? {}
    : { ...publishValidation.fieldErrors };
  const existingCategory = categoryRows.find((row) => row.id === values.categoryId);
  const duplicateSlug = articleRows.find(
    (row) => row.id !== values.id && row.slug === values.slug,
  );

  if (!input.slug.trim()) {
    fieldErrors.slug = "Article slug is required.";
  } else if (!hasKnowledgeSlugText(input.slug)) {
    fieldErrors.slug = "Article slug must include letters or numbers.";
  }

  if (!input.featuredImageRef.trim()) {
    fieldErrors.featuredImageRef = "Featured image is required.";
  } else if (!isKnowledgeArticleImageReference(input.featuredImageRef)) {
    fieldErrors.featuredImageRef =
      "Featured image must be SVG, PNG, WebP, JPG, JPEG or AVIF.";
  }

  if (!existingCategory) {
    fieldErrors.categoryId = "Choose an existing knowledge category.";
  } else if (existingCategory.visibility === "archived") {
    fieldErrors.categoryId = "Archived categories cannot be used for article drafts.";
  }

  if (duplicateSlug) {
    fieldErrors.slug = "Article slug already exists.";
  }

  return Object.keys(fieldErrors).length > 0 ? fieldErrors : null;
}

function toArticleWriteValues(
  values: KnowledgeArticleDraftValues,
  id: string,
  actorUserId: string,
  updatedAt: Date,
) {
  return {
    id,
    title: values.title,
    slug: values.slug,
    categoryId: values.categoryId,
    excerpt: values.excerpt,
    content: values.content,
    featuredImageRef: values.featuredImageRef,
    seoTitle: values.seoTitle,
    metaDescription: values.metaDescription,
    status: values.status,
    updatedByUserId: actorUserId,
    updatedAt,
  };
}

function getArticleUpdateSet(values: ReturnType<typeof toArticleWriteValues>) {
  return {
    title: values.title,
    slug: values.slug,
    categoryId: values.categoryId,
    excerpt: values.excerpt,
    content: values.content,
    featuredImageRef: values.featuredImageRef,
    seoTitle: values.seoTitle,
    metaDescription: values.metaDescription,
    status: values.status,
    updatedByUserId: values.updatedByUserId,
    updatedAt: values.updatedAt,
  };
}

function toArticleListLikeItem(
  values: KnowledgeArticleDraftValues,
  category: KnowledgeCategoryRow,
  updatedAt: Date,
) {
  return toKnowledgeArticleListItem({
    id: values.id!,
    title: values.title,
    slug: values.slug,
    categoryId: values.categoryId,
    excerpt: values.excerpt,
    content: values.content,
    featuredImageRef: values.featuredImageRef,
    seoTitle: values.seoTitle,
    metaDescription: values.metaDescription,
    status: values.status,
    updatedByUserId: null,
    publishedByUserId: null,
    createdAt: updatedAt,
    updatedAt,
    publishedAt: null,
    categoryName: category.name,
    categorySlug: category.slug,
    categoryVisibility: category.visibility,
    updatedByEmail: null,
    updatedByName: null,
    publishedByEmail: null,
    publishedByName: null,
  });
}

function rowToArticleDraftValues(row: KnowledgeArticleDraftRow): KnowledgeArticleDraftValues {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    categoryId: row.categoryId,
    excerpt: row.excerpt,
    content: row.content,
    featuredImageRef: row.featuredImageRef,
    seoTitle: row.seoTitle,
    metaDescription: row.metaDescription,
    status:
      row.status === "published" ||
      row.status === "hidden" ||
      row.status === "archived"
        ? row.status
        : "draft",
  };
}

function getMissingArticleValues(id: string): KnowledgeArticleDraftValues {
  return {
    id,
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

const articlePublishFieldLabels: Record<keyof KnowledgeArticleDraftValues, string> = {
  id: "Article",
  title: "Title",
  slug: "Slug",
  categoryId: "Category",
  excerpt: "Excerpt",
  content: "Content",
  featuredImageRef: "Featured image",
  seoTitle: "SEO title",
  metaDescription: "Meta description",
  status: "Status",
};

function getArticlePublicPath(values: KnowledgeArticleDraftValues) {
  return values.slug ? `/kien-thuc/${values.slug}` : "/kien-thuc";
}

function toPublishBlockers(
  fieldErrors: KnowledgeArticleFieldErrors,
  values: KnowledgeArticleDraftValues,
): KnowledgeArticlePublishBlocker[] {
  return Object.entries(fieldErrors).map(([field, message]) => {
    const typedField = field as keyof KnowledgeArticleDraftValues;

    return {
      id: `knowledge-article-${values.id ?? "draft"}-${field}`,
      field: typedField,
      label: articlePublishFieldLabels[typedField],
      message: message ?? "Fix this field before publishing.",
      targetId: `#knowledge-article-${typedField}`,
      publicPath: getArticlePublicPath(values),
    };
  });
}

function validateArticlePublishValues(
  articleRows: KnowledgeArticleDraftRow[],
  categoryRows: KnowledgeCategoryRow[],
  publishedRows: PublishedKnowledgeArticleRow[],
  values: KnowledgeArticleDraftValues,
) {
  const publishValidation = validateKnowledgeArticlePublishFields(values);
  const fieldErrors: KnowledgeArticleFieldErrors = publishValidation.success
    ? {}
    : { ...publishValidation.fieldErrors };
  const category = categoryRows.find((row) => row.id === values.categoryId);
  const duplicateDraftSlug = articleRows.find(
    (row) => row.id !== values.id && row.slug === values.slug,
  );
  const duplicatePublishedSlug = publishedRows.find(
    (row) => row.id !== values.id && row.slug === values.slug,
  );

  if (!category) {
    fieldErrors.categoryId = "Choose an existing visible knowledge category.";
  } else if (category.visibility !== "visible") {
    fieldErrors.categoryId =
      "Choose a visible category before publishing this article.";
  }

  if (duplicateDraftSlug || duplicatePublishedSlug) {
    fieldErrors.slug = "Article slug already exists.";
  }

  return Object.keys(fieldErrors).length > 0 ? fieldErrors : null;
}

function toPublishedArticleWriteValues(
  draft: KnowledgeArticleDraftValues,
  actorUserId: string,
  publishedAt: Date,
  existingPublishedRow: PublishedKnowledgeArticleRow | null,
): PublishedKnowledgeArticleRow {
  return {
    id: draft.id!,
    title: draft.title,
    slug: draft.slug,
    categoryId: draft.categoryId,
    excerpt: draft.excerpt,
    content: draft.content,
    featuredImageRef: draft.featuredImageRef,
    seoTitle: draft.seoTitle,
    metaDescription: draft.metaDescription,
    status: "published",
    isFeatured: existingPublishedRow?.isFeatured ?? false,
    featuredOrder: existingPublishedRow?.featuredOrder ?? null,
    publishedByUserId: actorUserId,
    publishedAt,
    updatedAt: publishedAt,
  };
}

function getPublishedArticleConflictSet(values: PublishedKnowledgeArticleRow) {
  return {
    title: values.title,
    slug: values.slug,
    categoryId: values.categoryId,
    excerpt: values.excerpt,
    content: values.content,
    featuredImageRef: values.featuredImageRef,
    seoTitle: values.seoTitle,
    metaDescription: values.metaDescription,
    status: values.status,
    isFeatured: values.isFeatured,
    featuredOrder: values.featuredOrder,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt,
    updatedAt: values.updatedAt,
  };
}

function toPublishedPublicArticle(
  values: PublishedKnowledgeArticleRow,
  category: KnowledgeCategoryRow,
) {
  return {
    id: values.id,
    title: values.title,
    slug: values.slug,
    href: `/kien-thuc/${values.slug}`,
    categoryId: values.categoryId,
    categoryName: category.name,
    categorySlug: category.slug,
    excerpt: values.excerpt,
    content: values.content,
    featuredImageRef: values.featuredImageRef,
    seoTitle: values.seoTitle,
    metaDescription: values.metaDescription,
    isFeatured: values.isFeatured,
    featuredOrder: values.featuredOrder,
    publishedAt: values.publishedAt,
  };
}

export async function saveKnowledgeArticleDraft(
  input: SaveKnowledgeArticleDraftInput,
  options: KnowledgeArticleServiceOptions,
): Promise<SaveKnowledgeArticleDraftResult> {
  const attemptedValues = toSubmittedArticleValues(input, input.id);
  const values = toArticleValues(input, input.id);

  const saveArticle = async (
    database: KnowledgeWriteClient,
  ): Promise<SaveKnowledgeArticleDraftResult> => {
    const updatedAt = options.now ?? new Date();
    const articleRows = await getKnowledgeArticleRows(database);
    const existingRow = input.id
      ? articleRows.find((row) => row.id === input.id) ?? null
      : null;

    if (input.id && !existingRow) {
      return {
        success: false,
        values: attemptedValues,
        formError: "Knowledge article was not found.",
      };
    }

    const categoryRows = await getKnowledgeCategoryRows(database);
    const fieldErrors = validateArticleValues(
      input,
      articleRows,
      categoryRows,
      values,
    );

    if (fieldErrors) {
      return {
        success: false,
        values: attemptedValues,
        fieldErrors,
        formError: "Check the highlighted article fields.",
      };
    }

    const category = categoryRows.find((row) => row.id === values.categoryId)!;
    const id = input.id ?? randomUUID();
    const savedValues: KnowledgeArticleDraftValues = { ...values, id };
    const writeValues = toArticleWriteValues(
      savedValues,
      id,
      options.actorUserId,
      updatedAt,
    );
    const previousSnapshot = toArticleRevisionSnapshot(existingRow);

    if (input.id) {
      const updatedRows = (await database
        .update(knowledgeArticles)
        .set(getArticleUpdateSet(writeValues))
        .where(eq(knowledgeArticles.id, input.id))
        .returning({ id: knowledgeArticles.id })) as { id: string }[];

      if (updatedRows.length === 0) {
        return {
          success: false,
          values: attemptedValues,
          formError: "Knowledge article was not found.",
        };
      }
    } else {
      await database
        .insert(knowledgeArticles)
        .values(writeValues)
        .returning({ id: knowledgeArticles.id });
    }

    await recordKnowledgeArticleRevision(
      database,
      {
        entityType: "knowledge_article",
        entityId: id,
        entityLabel: getArticleEntityLabel(savedValues),
        changeType: "draft_saved",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toArticleValuesRevisionSnapshot(savedValues, updatedAt),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values: savedValues,
      item: toArticleListLikeItem(savedValues, category, updatedAt),
      message: "Knowledge article draft saved.",
    };
  };

  try {
    if (options.dbClient) {
      return await saveArticle(options.dbClient);
    }

    return await withKnowledgeArticleWrite(saveArticle);
  } catch {
    return {
      success: false,
      values: attemptedValues,
      formError: articleSaveFailureMessage,
      retryable: true,
    };
  }
}

export async function publishKnowledgeArticle(
  input: PublishKnowledgeArticleInput,
  options: KnowledgeArticleServiceOptions,
): Promise<PublishKnowledgeArticleResult> {
  let lastValues = getMissingArticleValues(input.id);

  const publishArticle = async (
    database: KnowledgeWriteClient,
  ): Promise<PublishKnowledgeArticleResult> => {
    const articleRows = await getKnowledgeArticleRows(database);
    const row = articleRows.find((item) => item.id === input.id) ?? null;

    if (!row) {
      return {
        success: false,
        values: lastValues,
        formError: "Knowledge article was not found.",
      };
    }

    const values = rowToArticleDraftValues(row);
    lastValues = values;
    const categoryRows = await getKnowledgeCategoryRows(database);
    const publishedRows = await getPublishedKnowledgeArticleRows(database);
    const fieldErrors = validateArticlePublishValues(
      articleRows,
      categoryRows,
      publishedRows,
      values,
    );

    if (fieldErrors) {
      return {
        success: false,
        values,
        fieldErrors,
        blockers: toPublishBlockers(fieldErrors, values),
        formError: articlePublishBlockedMessage,
      };
    }

    const category = categoryRows.find((item) => item.id === values.categoryId)!;
    const publishedAt = options.now ?? new Date();
    const existingPublishedRow =
      publishedRows.find((item) => item.id === values.id) ?? null;
    const publishedValues = toPublishedArticleWriteValues(
      values,
      options.actorUserId,
      publishedAt,
      existingPublishedRow,
    );
    const previousSnapshot = toPublishedArticleRevisionSnapshot(
      existingPublishedRow,
    ) ?? toArticleValuesRevisionSnapshot(values, row.updatedAt);

    await database
      .insert(publishedKnowledgeArticles)
      .values(publishedValues)
      .onConflictDoUpdate({
        target: publishedKnowledgeArticles.id,
        set: getPublishedArticleConflictSet(publishedValues),
      });

    const updatedRows = (await database
      .update(knowledgeArticles)
      .set({
        status: "published",
        publishedByUserId: options.actorUserId,
        publishedAt,
        updatedByUserId: options.actorUserId,
        updatedAt: publishedAt,
      })
      .where(eq(knowledgeArticles.id, values.id!))
      .returning({ id: knowledgeArticles.id })) as { id: string }[];

    if (updatedRows.length === 0) {
      throw new Error("Knowledge article was not found during publish.");
    }

    await recordKnowledgeArticleRevision(
      database,
      {
        entityType: "knowledge_article",
        entityId: values.id!,
        entityLabel: getArticleEntityLabel(values),
        changeType: "published",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toPublishedArticleValuesRevisionSnapshot(publishedValues),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values: {
        ...values,
        status: "published",
      },
      publishedItem: toPublishedPublicArticle(publishedValues, category),
      message: "Knowledge article published.",
    };
  };

  try {
    if (options.dbClient) {
      return await publishArticle(options.dbClient);
    }

    return await withKnowledgeArticleWrite(publishArticle);
  } catch {
    return {
      success: false,
      values: lastValues,
      formError: articlePublishFailureMessage,
      retryable: true,
    };
  }
}

const featuredSlotFields = [
  "slot1ArticleId",
  "slot2ArticleId",
  "slot3ArticleId",
] as const satisfies readonly (keyof KnowledgeFeaturedArticleSlotValues)[];

function toFeaturedSlotValues(
  input: SaveFeaturedKnowledgeArticlesInput,
): KnowledgeFeaturedArticleSlotValues {
  return {
    slot1ArticleId: input.slot1ArticleId?.trim() || undefined,
    slot2ArticleId: input.slot2ArticleId?.trim() || undefined,
    slot3ArticleId: input.slot3ArticleId?.trim() || undefined,
  };
}

function getFeaturedSlotEntries(values: KnowledgeFeaturedArticleSlotValues) {
  return featuredSlotFields
    .map((field, index) => ({
      field,
      articleId: values[field]?.trim() || undefined,
      featuredOrder: index + 1,
    }))
    .filter((entry): entry is {
      field: keyof KnowledgeFeaturedArticleSlotValues;
      articleId: string;
      featuredOrder: number;
    } => Boolean(entry.articleId));
}

function isPublishedArticlePublicSafe(
  row: PublishedKnowledgeArticleRow,
  categoriesById: Map<string, KnowledgeCategoryRow>,
  now: Date,
) {
  const category = categoriesById.get(row.categoryId);

  return (
    row.status === "published" &&
    row.publishedAt instanceof Date &&
    row.publishedAt <= now &&
    category?.visibility === "visible"
  );
}

function validateFeaturedArticleSlots(
  values: KnowledgeFeaturedArticleSlotValues,
  publishedRows: PublishedKnowledgeArticleRow[],
  categoryRows: KnowledgeCategoryRow[],
  now: Date,
) {
  const fieldErrors: KnowledgeFeaturedArticleFieldErrors = {};
  const entries = getFeaturedSlotEntries(values);
  const seenArticleIds = new Set<string>();
  const publishedById = new Map(publishedRows.map((row) => [row.id, row]));
  const categoriesById = new Map(categoryRows.map((row) => [row.id, row]));

  for (const entry of entries) {
    if (seenArticleIds.has(entry.articleId)) {
      fieldErrors[entry.field] =
        "Each featured slot must use a different article.";
      continue;
    }

    seenArticleIds.add(entry.articleId);

    const row = publishedById.get(entry.articleId);

    if (!row) {
      fieldErrors[entry.field] = "Choose an existing published article.";
      continue;
    }

    if (!isPublishedArticlePublicSafe(row, categoriesById, now)) {
      fieldErrors[entry.field] =
        "Choose a published, current article in a visible category.";
    }
  }

  return Object.keys(fieldErrors).length > 0 ? fieldErrors : null;
}

export async function saveFeaturedKnowledgeArticles(
  input: SaveFeaturedKnowledgeArticlesInput,
  options: KnowledgeArticleServiceOptions,
): Promise<SaveFeaturedKnowledgeArticlesResult> {
  const values = toFeaturedSlotValues(input);

  const saveFeatured = async (
    database: KnowledgeWriteClient,
  ): Promise<SaveFeaturedKnowledgeArticlesResult> => {
    const updatedAt = options.now ?? new Date();
    const publishedRows = await getPublishedKnowledgeArticleRows(database);
    const categoryRows = await getKnowledgeCategoryRows(database);
    const fieldErrors = validateFeaturedArticleSlots(
      values,
      publishedRows,
      categoryRows,
      updatedAt,
    );

    if (fieldErrors) {
      return {
        success: false,
        values,
        fieldErrors,
        formError: featuredSaveBlockedMessage,
      };
    }

    const selectedOrderById = new Map(
      getFeaturedSlotEntries(values).map((entry) => [
        entry.articleId,
        entry.featuredOrder,
      ]),
    );
    const rowsToEvaluate = publishedRows.filter((row) =>
      row.isFeatured || selectedOrderById.has(row.id)
    );

    for (const row of rowsToEvaluate) {
      const nextOrder = selectedOrderById.get(row.id) ?? null;
      const nextIsFeatured = nextOrder !== null;

      if (row.isFeatured === nextIsFeatured && row.featuredOrder === nextOrder) {
        continue;
      }

      const nextRow: PublishedKnowledgeArticleRow = {
        ...row,
        isFeatured: nextIsFeatured,
        featuredOrder: nextOrder,
        updatedAt,
      };
      const updatedRows = (await database
        .update(publishedKnowledgeArticles)
        .set({
          isFeatured: nextRow.isFeatured,
          featuredOrder: nextRow.featuredOrder,
          updatedAt,
        })
        .where(eq(publishedKnowledgeArticles.id, row.id))
        .returning({ id: publishedKnowledgeArticles.id })) as { id: string }[];

      if (updatedRows.length === 0) {
        throw new Error("Knowledge article was not found during featured save.");
      }

      await recordKnowledgeArticleRevision(
        database,
        {
          entityType: "knowledge_article",
          entityId: row.id,
          entityLabel: getArticleEntityLabel(row),
          changeType: "updated",
          actorUserId: options.actorUserId,
          previousSnapshot: toPublishedArticleRevisionSnapshot(row),
          newSnapshot: toPublishedArticleValuesRevisionSnapshot(nextRow),
        },
        options.recordRevisionFn,
      );
    }

    return {
      success: true,
      values,
      message: "Featured knowledge articles saved.",
    };
  };

  try {
    if (options.dbClient) {
      return await saveFeatured(options.dbClient);
    }

    return await withKnowledgeArticleWrite(saveFeatured);
  } catch {
    return {
      success: false,
      values,
      formError: featuredSaveFailureMessage,
      retryable: true,
    };
  }
}

async function getDefaultPublishedArticleCountByCategory(
  database: KnowledgeSelectClient,
  categoryId: string,
) {
  const rows = await database
    .select({ id: publishedKnowledgeArticles.id })
    .from(publishedKnowledgeArticles)
    .where(and(
      eq(publishedKnowledgeArticles.categoryId, categoryId),
      eq(publishedKnowledgeArticles.status, "published"),
    )!);

  return rows.length;
}

export async function archiveKnowledgeCategory(
  input: ArchiveKnowledgeCategoryInput,
  options: KnowledgeServiceOptions,
): Promise<ArchiveKnowledgeCategoryResult> {
  const archiveCategory = async (
    database: KnowledgeWriteClient,
  ): Promise<ArchiveKnowledgeCategoryResult> => {
    const rows = await getKnowledgeCategoryRows(database);
    const row = rows.find((item) => item.id === input.id);

    if (!row) {
      return {
        success: false,
        formError: "Knowledge category was not found.",
      };
    }

    const publishedArticleCount = options.getPublishedArticleCountByCategoryFn
      ? await options.getPublishedArticleCountByCategoryFn(input.id)
      : await getDefaultPublishedArticleCountByCategory(database, input.id);

    if (publishedArticleCount > 0) {
      return {
        success: false,
        values: rowToValues(row),
        formError:
          "Cannot archive this category yet. move published articles to another category first.",
      };
    }

    const updatedAt = options.now ?? new Date();
    const archivedValues: KnowledgeCategoryValues = {
      ...rowToValues(row),
      visibility: "archived",
    };
    const updatedRows = (await database
      .update(knowledgeCategories)
      .set({
        visibility: "archived",
        updatedByUserId: options.actorUserId,
        updatedAt,
      })
      .where(eq(knowledgeCategories.id, input.id))
      .returning({ id: knowledgeCategories.id })) as { id: string }[];

    if (updatedRows.length === 0) {
      return {
        success: false,
        values: archivedValues,
        formError: "Knowledge category was not found.",
      };
    }

    return {
      success: true,
      values: archivedValues,
      message: "Knowledge category archived.",
    };
  };

  try {
    if (options.dbClient) {
      return await archiveCategory(options.dbClient);
    }

    return await withKnowledgeCategoryWrite(archiveCategory);
  } catch {
    return {
      success: false,
      formError: archiveFailureMessage,
      retryable: true,
    };
  }
}
