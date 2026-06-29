import type {
  RevisionSnapshot,
  RevisionSnapshotPayload,
} from "@server/revisions/revisions.types";

export const FAQ_VISIBILITIES = [
  "draft",
  "visible",
  "hidden",
  "archived",
] as const;

export const FAQ_SUPPORTED_PAGE_SLUGS = [
  "home",
  "giai-phap",
  "lien-he",
] as const;

export type FaqVisibility = (typeof FAQ_VISIBILITIES)[number];
export type FaqPageSlug = (typeof FAQ_SUPPORTED_PAGE_SLUGS)[number];
export type FaqStatusVariant =
  | "danger"
  | "info"
  | "neutral"
  | "success"
  | "warning";

export interface FaqDraftValues {
  id?: string;
  question: string;
  answer: string;
  visibility: FaqVisibility;
  displayOrder: number;
  pageSlugs: FaqPageSlug[];
}

export type FaqDraftFormValues = Omit<FaqDraftValues, "displayOrder"> & {
  displayOrder: number | string;
};

export interface FaqDraftJoinRow {
  id: string;
  question: string;
  answer: string;
  visibility: string;
  displayOrder: number;
  updatedByUserId: string | null;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  updatedByEmail: string | null;
  updatedByName: string | null;
  publishedByEmail: string | null;
  publishedByName: string | null;
  pageSlug: string | null;
}

export interface PublishedFaqJoinRow {
  id: string;
  question: string;
  answer: string;
  visibility: string;
  displayOrder: number;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date;
  pageSlug: string | null;
}

export type FaqFieldErrors = Partial<Record<keyof FaqDraftValues, string>>;

export interface FaqPublishBlocker {
  id: string;
  field: keyof FaqFieldErrors;
  label: string;
  message: string;
  level: "blocker";
  targetId: string;
}

export interface FaqListItem extends FaqDraftValues {
  id: string;
  statusLabel: string;
  statusVariant: FaqStatusVariant;
  lifecycleLabel: string;
  lifecycleVariant: FaqStatusVariant;
  pageSummary: string;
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
}

export interface PublicFaq {
  question: string;
  answer: string;
}

export interface PublishedFaqsForPageModel {
  source: "published" | "fallback";
  items: PublicFaq[];
}

export type FaqRevisionSnapshot = RevisionSnapshot;
export type FaqRevisionSnapshotPayload = RevisionSnapshotPayload;

export type SaveFaqDraftResult =
  | {
      success: true;
      values: FaqDraftValues;
      item: FaqListItem | FaqDraftValues;
      message: string;
      fieldErrors?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values: FaqDraftValues;
      fieldErrors?: FaqFieldErrors;
      formError?: string;
      retryable?: boolean;
      item?: never;
      message?: never;
    };

export type PublishFaqResult =
  | {
      success: true;
      draft: FaqDraftValues;
      publishedItems: PublicFaq[];
      message: string;
      fieldErrors?: never;
      blockers?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      draft: FaqDraftValues;
      fieldErrors?: FaqFieldErrors;
      blockers?: FaqPublishBlocker[];
      formError?: string;
      retryable?: boolean;
      publishedItems?: never;
      message?: never;
    };

export type HideFaqResult =
  | {
      success: true;
      values: FaqDraftValues;
      message: string;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values?: FaqDraftValues;
      formError?: string;
      retryable?: boolean;
      message?: never;
    };

export interface FaqMutationOptions {
  actorUserId: string;
  now?: Date;
  recordRevisionFn?: (
    input: import("@server/revisions/revisions.types").RecordRevisionInput,
  ) => Promise<unknown>;
}
