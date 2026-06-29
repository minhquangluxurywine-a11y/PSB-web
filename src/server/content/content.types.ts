import type { FixedPublicPageKey } from "./page-registry";

export type PublicPageLifecycleStatus =
  | "setup_required"
  | "draft"
  | "draft_changes"
  | "published";

export type PublicPageStatusVariant = "info" | "neutral" | "success" | "warning";

export interface AdminPublicPageListItem {
  key: FixedPublicPageKey;
  slug: string;
  label: string;
  publicPath: string;
  editorPath: string;
  status: PublicPageLifecycleStatus;
  statusLabel: string;
  statusVariant: PublicPageStatusVariant;
  updatedAt: Date | null;
  updatedAtLabel: string;
  updatedByUserId: string | null;
  updatedByEmail: string | null;
  updatedByName: string | null;
  publishedAt: Date | null;
  publishedAtLabel: string;
  publishedByUserId: string | null;
  publishedByEmail: string | null;
  publishedByName: string | null;
}

export interface PageSeoHeroValues {
  pageSlug: FixedPublicPageKey;
  seoTitle: string;
  metaDescription: string;
  heroEyebrow: string;
  heroTitle: string;
  heroDescription: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  heroMediaRef: string;
}

export type PageSeoHeroFieldErrors = Partial<
  Record<keyof PageSeoHeroValues, string>
>;

export type PageSectionFieldType =
  | "text"
  | "textarea"
  | "url"
  | "mediaRef"
  | "reference";

export interface PageSectionFieldDefinition {
  key: string;
  label: string;
  type: PageSectionFieldType;
  requiredForPublish?: boolean;
  maxLength?: number;
  help?: string;
  defaultValue?: string;
}

export interface PageSectionItemDefinition {
  id: string;
  label: string;
  order: number;
  fields: PageSectionFieldDefinition[];
}

export interface PageSectionDefinition {
  key: string;
  label: string;
  description?: string;
  order: number;
  canDisable: boolean;
  disableRequiresConfirmation?: boolean;
  fields: PageSectionFieldDefinition[];
  items?: PageSectionItemDefinition[];
}

export interface PageSectionItemDraft {
  id: string;
  order: number;
  fields: Record<string, string>;
}

export interface PageSectionDraft {
  key: string;
  enabled: boolean;
  order: number;
  fields: Record<string, string>;
  disableConfirmed?: boolean;
  items?: PageSectionItemDraft[];
}

export interface PageSectionsDraftState {
  version: 1;
  sections: PageSectionDraft[];
}

export interface PageSectionsDraftValues {
  pageSlug: FixedPublicPageKey;
  sectionsDraft: PageSectionsDraftState;
}

export type PageSectionFieldErrors = Record<string, string>;

export interface PageSectionChecklistItem {
  id: string;
  level: "ok" | "warning" | "blocker";
  message: string;
  sectionKey?: string;
  fieldPath?: string;
}

export interface PageSectionsPublishValidationResult {
  valid: boolean;
  fieldErrors: PageSectionFieldErrors;
  checklist: PageSectionChecklistItem[];
}

export interface PageDraftPreviewMediaWarning {
  id: string;
  label: string;
  value: string;
  message: string;
  editHref: string;
}

export interface PageDraftPreviewModel {
  page: AdminPublicPageListItem;
  seoHero: PageSeoHeroValues;
  sections: PageSectionDraft[];
  definitionsByKey: Map<string, PageSectionDefinition>;
  publishValidation: PageSectionsPublishValidationResult;
  mediaWarnings: PageDraftPreviewMediaWarning[];
}

export type PublishedFixedPageContentSource = "published" | "fallback";

export interface PublishedFixedPageSummary {
  key: FixedPublicPageKey;
  slug: FixedPublicPageKey;
  label: string;
  publicPath: string;
}

export interface PublishedFixedPageContentModel {
  source: PublishedFixedPageContentSource;
  page: PublishedFixedPageSummary;
  seoHero: PageSeoHeroValues;
  sections: PageSectionDraft[];
  definitionsByKey: Map<string, PageSectionDefinition>;
  sectionsByKey: Map<string, PageSectionDraft>;
  publishedAt: Date | null;
  publishedByUserId: string | null;
  publishedByEmail: string | null;
  publishedByName: string | null;
}

export interface PagePublishBlocker {
  id: string;
  level: "blocker" | "warning";
  message: string;
  label: string;
  fieldPath?: string;
  sectionKey?: string;
  targetId: string;
  publicPath: string;
}

export interface PagePublishDraftSnapshot {
  page: PublishedFixedPageSummary;
  seoHero: PageSeoHeroValues;
  sectionsDraft: PageSectionsDraftState;
  publishValidation: PageSectionsPublishValidationResult;
}

export type UpdatePageSeoHeroDraftResult =
  | {
      success: true;
      values: PageSeoHeroValues;
      message: string;
    }
  | {
      success: false;
      values: PageSeoHeroValues;
      fieldErrors?: PageSeoHeroFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export type UpdatePageSectionsDraftResult =
  | {
      success: true;
      values: PageSectionsDraftValues;
      message: string;
    }
  | {
      success: false;
      values: PageSectionsDraftValues;
      fieldErrors?: PageSectionFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export type PublishFixedPageContentResult =
  | {
      success: true;
      publishedValues: PublishedFixedPageContentModel;
      message: string;
    }
  | {
      success: false;
      draft: PagePublishDraftSnapshot;
      blockers?: PagePublishBlocker[];
      fieldErrors?: PageSectionFieldErrors;
      formError?: string;
      retryable?: boolean;
    };
