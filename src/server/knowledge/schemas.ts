import { z } from "zod";

import {
  IMAGE_MEDIA_EXTENSIONS,
  isSupportedMediaReference,
} from "@server/media/schemas";
import {
  KNOWLEDGE_ARTICLE_STATUSES,
  KNOWLEDGE_CATEGORY_VISIBILITIES,
  type KnowledgeArticleDraftValues,
  type KnowledgeArticleFieldErrors,
  type KnowledgeArticlePublishValidationResult,
  type KnowledgeArticleStatus,
  type KnowledgeCategoryVisibility,
} from "./knowledge.types";

export const KNOWLEDGE_ARTICLE_IMAGE_MEDIA_EXTENSIONS =
  IMAGE_MEDIA_EXTENSIONS.filter((extension) => extension !== ".ico");

function optionalId(value: unknown) {
  const normalized = value == null ? "" : String(value).trim();

  return normalized || undefined;
}

function trimmedString(max: number, message: string) {
  return z.preprocess(
    (value) => (value == null ? "" : String(value)),
    z.string().trim().max(max, message),
  );
}

export function hasKnowledgeSlugText(value: string) {
  return value === "" || /[\p{L}\p{N}]/u.test(value);
}

function numberFromForm(value: unknown) {
  if (value == null || value === "") {
    return 0;
  }

  if (typeof value === "string" && !/^-?\d+$/.test(value.trim())) {
    return Number.NaN;
  }

  return Number(value);
}

export const knowledgeCategoryVisibilitySchema = z.enum(
  KNOWLEDGE_CATEGORY_VISIBILITIES,
);

export const knowledgeArticleStatusSchema = z.enum(KNOWLEDGE_ARTICLE_STATUSES);

export function isKnowledgeArticleImageReference(value: string) {
  return isSupportedMediaReference(value, KNOWLEDGE_ARTICLE_IMAGE_MEDIA_EXTENSIONS);
}

export function isKnowledgeArticleStatus(
  value: string,
): value is KnowledgeArticleStatus {
  return (KNOWLEDGE_ARTICLE_STATUSES as readonly string[]).includes(value);
}

export const saveKnowledgeCategorySchema = z.object({
  id: z.preprocess(optionalId, z.string().optional()),
  name: trimmedString(120, "Category name cannot exceed 120 characters.")
    .pipe(z.string().min(1, "Category name is required.")),
  slug: trimmedString(120, "Category slug cannot exceed 120 characters.")
    .pipe(z.string().refine(
      hasKnowledgeSlugText,
      "Category slug must include letters or numbers.",
    )),
  visibility: z.preprocess(
    (value) => (value == null || value === "" ? "visible" : value),
    knowledgeCategoryVisibilitySchema,
  ),
  displayOrder: z.preprocess(
    numberFromForm,
    z
      .number({ error: "Display order must be a number." })
      .int("Display order must be an integer.")
      .min(0, "Display order cannot be less than 0.")
      .max(9999, "Display order cannot exceed 9999."),
  ),
});

export type SaveKnowledgeCategoryInput = z.infer<
  typeof saveKnowledgeCategorySchema
>;

export const saveKnowledgeArticleDraftSchema = z.object({
  id: z.preprocess(optionalId, z.string().optional()),
  title: trimmedString(160, "Article title cannot exceed 160 characters.")
    .pipe(z.string().min(1, "Article title is required.")),
  slug: trimmedString(160, "Article slug cannot exceed 160 characters.")
    .pipe(z.string().min(1, "Article slug is required."))
    .pipe(z.string().refine(
      hasKnowledgeSlugText,
      "Article slug must include letters or numbers.",
    )),
  categoryId: trimmedString(120, "Category is invalid.")
    .pipe(z.string().min(1, "Category is required.")),
  excerpt: trimmedString(600, "Excerpt cannot exceed 600 characters.")
    .pipe(z.string().min(1, "Excerpt is required.")),
  content: trimmedString(50000, "Content cannot exceed 50000 characters.")
    .pipe(z.string().min(1, "Content is required.")),
  featuredImageRef: trimmedString(
    2048,
    "Featured image reference cannot exceed 2048 characters.",
  )
    .pipe(z.string().min(1, "Featured image is required."))
    .pipe(z.string().refine(
      isKnowledgeArticleImageReference,
      "Featured image must be SVG, PNG, WebP, JPG, JPEG or AVIF.",
    )),
  seoTitle: trimmedString(120, "SEO title cannot exceed 120 characters.")
    .pipe(z.string().min(1, "SEO title is required.")),
  metaDescription: trimmedString(
    300,
    "Meta description cannot exceed 300 characters.",
  )
    .pipe(z.string().min(1, "Meta description is required.")),
  status: z.preprocess(() => "draft", z.literal("draft")),
});

export type SaveKnowledgeArticleDraftInput = z.infer<
  typeof saveKnowledgeArticleDraftSchema
>;

export const publishKnowledgeArticleSchema = z.object({
  id: z.string().trim().min(1, "Knowledge article is required."),
});

export type PublishKnowledgeArticleInput = z.infer<
  typeof publishKnowledgeArticleSchema
>;

export const saveFeaturedKnowledgeArticlesSchema = z.object({
  slot1ArticleId: z.preprocess(optionalId, z.string().optional()),
  slot2ArticleId: z.preprocess(optionalId, z.string().optional()),
  slot3ArticleId: z.preprocess(optionalId, z.string().optional()),
});

export type SaveFeaturedKnowledgeArticlesInput = z.infer<
  typeof saveFeaturedKnowledgeArticlesSchema
>;

export function validateKnowledgeArticlePublishFields(
  values: Omit<KnowledgeArticleDraftValues, "id"> & { id?: string },
): KnowledgeArticlePublishValidationResult {
  const fieldErrors: KnowledgeArticleFieldErrors = {};

  if (!values.title.trim()) {
    fieldErrors.title = "Article title is required.";
  }

  if (!values.slug.trim()) {
    fieldErrors.slug = "Article slug is required.";
  } else if (!hasKnowledgeSlugText(values.slug)) {
    fieldErrors.slug = "Article slug must include letters or numbers.";
  }

  if (!values.categoryId.trim()) {
    fieldErrors.categoryId = "Category is required.";
  }

  if (!values.excerpt.trim()) {
    fieldErrors.excerpt = "Excerpt is required.";
  }

  if (!values.content.trim()) {
    fieldErrors.content = "Content is required.";
  }

  if (!values.featuredImageRef.trim()) {
    fieldErrors.featuredImageRef = "Featured image is required.";
  } else if (!isKnowledgeArticleImageReference(values.featuredImageRef)) {
    fieldErrors.featuredImageRef =
      "Featured image must be SVG, PNG, WebP, JPG, JPEG or AVIF.";
  }

  if (!values.seoTitle.trim()) {
    fieldErrors.seoTitle = "SEO title is required.";
  }

  if (!values.metaDescription.trim()) {
    fieldErrors.metaDescription = "Meta description is required.";
  }

  return Object.keys(fieldErrors).length > 0
    ? { success: false, fieldErrors }
    : { success: true };
}

export const archiveKnowledgeCategorySchema = z.object({
  id: z.string().trim().min(1, "Knowledge category is required."),
});

export type ArchiveKnowledgeCategoryInput = z.infer<
  typeof archiveKnowledgeCategorySchema
>;

export function isKnowledgeCategoryVisibility(
  value: string,
): value is KnowledgeCategoryVisibility {
  return (KNOWLEDGE_CATEGORY_VISIBILITIES as readonly string[]).includes(value);
}
