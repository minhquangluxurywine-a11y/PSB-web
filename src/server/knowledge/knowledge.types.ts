import type {
  RecordRevisionInput,
  RevisionSnapshot,
  RevisionSnapshotPayload,
} from "@server/revisions/revisions.types";

export const KNOWLEDGE_CATEGORY_VISIBILITIES = [
  "visible",
  "hidden",
  "archived",
] as const;

export const KNOWLEDGE_ARTICLE_STATUSES = [
  "draft",
  "published",
  "hidden",
  "archived",
] as const;

export type KnowledgeCategoryVisibility =
  (typeof KNOWLEDGE_CATEGORY_VISIBILITIES)[number];

export type KnowledgeArticleStatus = (typeof KNOWLEDGE_ARTICLE_STATUSES)[number];

export type KnowledgeCategoryStatusVariant =
  | "danger"
  | "info"
  | "neutral"
  | "success"
  | "warning";

export type KnowledgeArticleStatusVariant = KnowledgeCategoryStatusVariant;

export interface KnowledgeCategoryValues {
  id?: string;
  name: string;
  slug: string;
  visibility: KnowledgeCategoryVisibility;
  displayOrder: number;
}

export interface KnowledgeCategoryRow {
  id: string;
  name: string;
  nameKey: string;
  slug: string;
  visibility: string;
  displayOrder: number;
  updatedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type KnowledgeCategoryFieldErrors = Partial<
  Record<keyof KnowledgeCategoryValues, string>
>;

export interface KnowledgeCategoryListItem extends KnowledgeCategoryValues {
  id: string;
  nameKey: string;
  statusLabel: string;
  statusVariant: KnowledgeCategoryStatusVariant;
  updatedAt: Date;
  updatedAtLabel: string;
  updatedByUserId: string | null;
}

export interface KnowledgeCategoryOption {
  id: string;
  name: string;
  slug: string;
  visibility: KnowledgeCategoryVisibility;
}

export interface KnowledgeArticleDraftValues {
  id?: string;
  title: string;
  slug: string;
  categoryId: string;
  excerpt: string;
  content: string;
  featuredImageRef: string;
  seoTitle: string;
  metaDescription: string;
  status: KnowledgeArticleStatus;
}

export interface KnowledgeArticleDraftRow {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  excerpt: string;
  content: string;
  featuredImageRef: string;
  seoTitle: string;
  metaDescription: string;
  status: string;
  updatedByUserId: string | null;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
}

export interface PublishedKnowledgeArticleRow {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  excerpt: string;
  content: string;
  featuredImageRef: string;
  seoTitle: string;
  metaDescription: string;
  status: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  publishedByUserId: string | null;
  publishedAt: Date;
  updatedAt: Date;
}

export type KnowledgeArticleFieldErrors = Partial<
  Record<keyof KnowledgeArticleDraftValues, string>
>;

export interface KnowledgeArticleListItem extends KnowledgeArticleDraftValues {
  id: string;
  categoryName: string;
  categorySlug: string;
  categoryVisibility: KnowledgeCategoryVisibility;
  statusLabel: string;
  statusVariant: KnowledgeArticleStatusVariant;
  updatedAt: Date;
  updatedAtLabel: string;
  updatedByUserId: string | null;
  updatedByEmail: string | null;
  updatedByName: string | null;
  publishedAt: Date | null;
  publishedAtLabel: string;
  publishedByUserId: string | null;
  publishedByEmail: string | null;
  publishedByName: string | null;
  editHref: string;
}

export type KnowledgeArticleRevisionSnapshot = RevisionSnapshot;
export type KnowledgeArticleRevisionSnapshotPayload = RevisionSnapshotPayload;

export type KnowledgeArticlePublishValidationResult =
  | {
      success: true;
      fieldErrors?: never;
    }
  | {
      success: false;
      fieldErrors: KnowledgeArticleFieldErrors;
    };

export interface PublicKnowledgeCategory {
  id: string;
  name: string;
  slug: string;
}

export interface PublicKnowledgeArticle {
  id: string;
  title: string;
  slug: string;
  href: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  excerpt: string;
  content: string;
  featuredImageRef: string;
  seoTitle: string;
  metaDescription: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  publishedAt: Date;
}

export interface PublicKnowledgeCategoriesModel {
  source: "persisted" | "fallback";
  items: PublicKnowledgeCategory[];
}

export interface PublicKnowledgeArticlesModel {
  source: "published" | "fallback";
  items: PublicKnowledgeArticle[];
  totalCount: number;
  hasActiveFilters: boolean;
}

export interface KnowledgeFeaturedArticleSlotValues {
  slot1ArticleId?: string;
  slot2ArticleId?: string;
  slot3ArticleId?: string;
}

export type KnowledgeFeaturedArticleFieldErrors = Partial<
  Record<keyof KnowledgeFeaturedArticleSlotValues, string>
>;

export interface KnowledgeFeaturedArticleOption {
  id: string;
  title: string;
  slug: string;
  href: string;
  categoryName: string;
  categorySlug: string;
  publishedAt: Date;
  publishedAtLabel: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  isPublicSafe: boolean;
  statusLabel: string;
  statusVariant: KnowledgeArticleStatusVariant;
}

export interface KnowledgeFeaturedArticleAdminModel {
  values: KnowledgeFeaturedArticleSlotValues;
  options: KnowledgeFeaturedArticleOption[];
  unsafeFeatured: KnowledgeFeaturedArticleOption[];
  featuredCount: number;
  featuredLimit: 3;
}

export interface KnowledgeArticlePublishBlocker {
  id: string;
  field: keyof KnowledgeArticleDraftValues;
  label: string;
  message: string;
  targetId: string;
  publicPath: string;
}

export type SaveKnowledgeCategoryResult =
  | {
      success: true;
      values: KnowledgeCategoryValues;
      item: KnowledgeCategoryListItem | KnowledgeCategoryValues;
      message: string;
      fieldErrors?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values: KnowledgeCategoryValues;
      fieldErrors?: KnowledgeCategoryFieldErrors;
      formError?: string;
      retryable?: boolean;
      item?: never;
      message?: never;
    };

export type SaveKnowledgeArticleDraftResult =
  | {
      success: true;
      values: KnowledgeArticleDraftValues;
      item: KnowledgeArticleListItem | KnowledgeArticleDraftValues;
      message: string;
      fieldErrors?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values: KnowledgeArticleDraftValues;
      fieldErrors?: KnowledgeArticleFieldErrors;
      formError?: string;
      retryable?: boolean;
      item?: never;
      message?: never;
    };

export type PublishKnowledgeArticleResult =
  | {
      success: true;
      values: KnowledgeArticleDraftValues;
      publishedItem: PublicKnowledgeArticle;
      message: string;
      blockers?: never;
      fieldErrors?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values: KnowledgeArticleDraftValues;
      blockers?: KnowledgeArticlePublishBlocker[];
      fieldErrors?: KnowledgeArticleFieldErrors;
      formError: string;
      retryable?: boolean;
      publishedItem?: never;
      message?: never;
    };

export type SaveFeaturedKnowledgeArticlesResult =
  | {
      success: true;
      values: KnowledgeFeaturedArticleSlotValues;
      message: string;
      fieldErrors?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values: KnowledgeFeaturedArticleSlotValues;
      fieldErrors?: KnowledgeFeaturedArticleFieldErrors;
      formError?: string;
      retryable?: boolean;
      message?: never;
    };

export type ArchiveKnowledgeCategoryResult =
  | {
      success: true;
      values: KnowledgeCategoryValues;
      message: string;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values?: KnowledgeCategoryValues;
      formError: string;
      retryable?: boolean;
      message?: never;
    };

export interface KnowledgeCategoryMutationOptions {
  actorUserId: string;
  now?: Date;
  getPublishedArticleCountByCategoryFn?: (categoryId: string) => Promise<number>;
}

export interface KnowledgeArticleMutationOptions {
  actorUserId: string;
  now?: Date;
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>;
}
