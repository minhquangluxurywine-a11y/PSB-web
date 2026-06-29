import type {
  RevisionSnapshot,
  RevisionSnapshotPayload,
} from "@server/revisions/revisions.types";

export const FREE_RESOURCE_VISIBILITIES = [
  "draft",
  "visible",
  "hidden",
  "archived",
] as const;

export type FreeResourceVisibility = (typeof FREE_RESOURCE_VISIBILITIES)[number];
export type FreeResourceStatusVariant =
  | "danger"
  | "info"
  | "neutral"
  | "success"
  | "warning";

export interface FreeResourceDraftValues {
  id?: string;
  name: string;
  description: string;
  fileRef: string;
  visibility: FreeResourceVisibility;
  leadFormSchema: string;
  leadFormTitle: string;
  leadFormDescription: string;
  leadFormSubmitLabel: string;
  leadFormPrivacyNote: string;
}

export interface FreeResourceDraftRow {
  id: string;
  name: string | null;
  description: string | null;
  fileRef: string | null;
  visibility: string;
  leadFormSchema: string | null;
  leadFormTitle: string | null;
  leadFormDescription: string | null;
  leadFormSubmitLabel: string | null;
  leadFormPrivacyNote: string | null;
  updatedByUserId: string | null;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
}

export interface PublishedFreeResourceRow {
  id: string;
  name: string | null;
  description: string | null;
  fileRef: string | null;
  visibility: string;
  leadFormSchema: string | null;
  leadFormTitle: string | null;
  leadFormDescription: string | null;
  leadFormSubmitLabel: string | null;
  leadFormPrivacyNote: string | null;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date;
}

export type FreeResourceFieldErrors = Partial<
  Record<keyof FreeResourceDraftValues, string>
>;

export interface FreeResourcePublishBlocker {
  id: string;
  field: keyof FreeResourceFieldErrors;
  label: string;
  message: string;
  level: "blocker";
  targetId: string;
}

export interface FreeResourceListItem extends FreeResourceDraftValues {
  id: string;
  statusLabel: string;
  statusVariant: FreeResourceStatusVariant;
  lifecycleLabel: string;
  lifecycleVariant: FreeResourceStatusVariant;
  fileSummary: string;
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

export interface PublicFreeResource {
  id: string;
  name: string;
  description: string;
  leadFormSchema: string;
  leadFormTitle: string;
  leadFormDescription: string;
  leadFormSubmitLabel: string;
  leadFormPrivacyNote: string;
}

export interface PublishedFreeResourceLeadTarget extends PublicFreeResource {
  fileRef: string;
}

export interface PublishedFreeResourcesModel {
  source: "published";
  items: PublicFreeResource[];
}

export type FreeResourceRevisionSnapshot = RevisionSnapshot;
export type FreeResourceRevisionSnapshotPayload = RevisionSnapshotPayload;

export type SaveFreeResourceDraftResult =
  | {
      success: true;
      values: FreeResourceDraftValues;
      item: FreeResourceListItem | FreeResourceDraftValues;
      message: string;
      fieldErrors?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values: FreeResourceDraftValues;
      fieldErrors?: FreeResourceFieldErrors;
      formError?: string;
      retryable?: boolean;
      item?: never;
      message?: never;
    };

export type PublishFreeResourceResult =
  | {
      success: true;
      draft: FreeResourceDraftValues;
      publishedItem: PublicFreeResource | null;
      message: string;
      fieldErrors?: never;
      blockers?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      draft: FreeResourceDraftValues;
      fieldErrors?: FreeResourceFieldErrors;
      blockers?: FreeResourcePublishBlocker[];
      formError?: string;
      retryable?: boolean;
      publishedItem?: never;
      message?: never;
    };

export type HideFreeResourceResult =
  | {
      success: true;
      values: FreeResourceDraftValues;
      message: string;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values?: FreeResourceDraftValues;
      formError?: string;
      retryable?: boolean;
      message?: never;
    };

export interface FreeResourceMutationOptions {
  actorUserId: string;
  now?: Date;
  recordRevisionFn?: (
    input: import("@server/revisions/revisions.types").RecordRevisionInput,
  ) => Promise<unknown>;
}
