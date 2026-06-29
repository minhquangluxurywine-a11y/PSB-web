import type {
  RevisionSnapshot,
  RevisionSnapshotPayload,
} from "@server/revisions/revisions.types";

export const SAMPLE_WEBSITE_VISIBILITIES = [
  "draft",
  "visible",
  "hidden",
  "archived",
] as const;

export type SampleWebsiteVisibility = (typeof SAMPLE_WEBSITE_VISIBILITIES)[number];
export type SampleWebsiteStatusVariant =
  | "danger"
  | "info"
  | "neutral"
  | "success"
  | "warning";

export interface SampleWebsiteDraftValues {
  id?: string;
  name: string;
  industry: string;
  priceFrom: string;
  shortDescription: string;
  thumbnailRef: string;
  desktopImageRef: string;
  mobileImageRef: string;
  demoHref: string;
  quoteCtaLabel: string;
  quoteCtaHref: string;
  visibility: SampleWebsiteVisibility;
  displayOrder: number;
}

export interface SampleWebsiteDraftRow {
  id: string;
  name: string | null;
  industry: string | null;
  priceFrom: string | null;
  shortDescription: string | null;
  thumbnailRef: string | null;
  desktopImageRef: string | null;
  mobileImageRef: string | null;
  demoHref: string | null;
  quoteCtaLabel: string | null;
  quoteCtaHref: string | null;
  visibility: string;
  displayOrder: number;
  updatedByUserId: string | null;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
}

export interface PublishedSampleWebsiteRow {
  id: string;
  name: string | null;
  industry: string | null;
  priceFrom: string | null;
  shortDescription: string | null;
  thumbnailRef: string | null;
  desktopImageRef: string | null;
  mobileImageRef: string | null;
  demoHref: string | null;
  quoteCtaLabel: string | null;
  quoteCtaHref: string | null;
  visibility: string;
  displayOrder: number;
  publishedByUserId: string | null;
  publishedAt: Date;
}

export type SampleWebsiteFieldErrors = Partial<
  Record<keyof SampleWebsiteDraftValues, string>
>;

export interface SampleWebsitePublishBlocker {
  id: string;
  field: keyof SampleWebsiteFieldErrors;
  label: string;
  message: string;
  level: "blocker";
  targetId: string;
}

export interface SampleWebsiteListItem extends SampleWebsiteDraftValues {
  id: string;
  statusLabel: string;
  statusVariant: SampleWebsiteStatusVariant;
  lifecycleLabel: string;
  lifecycleVariant: SampleWebsiteStatusVariant;
  mediaSummary: string;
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

export interface PublicSampleWebsite {
  id: string;
  name: string;
  industry: string;
  priceFrom: string;
  price: string;
  shortDescription: string;
  caption: string;
  thumbnailRef: string;
  desktopImageRef: string;
  mobileImageRef: string;
  demoHref: string;
  quoteCtaLabel: string;
  quoteCtaHref: string;
}

export interface PublishedSampleWebsitesModel {
  source: "published" | "fallback";
  items: PublicSampleWebsite[];
  industries: string[];
}

export type SampleWebsiteRevisionSnapshot = RevisionSnapshot;
export type SampleWebsiteRevisionSnapshotPayload = RevisionSnapshotPayload;

export type SaveSampleWebsiteDraftResult =
  | {
      success: true;
      values: SampleWebsiteDraftValues;
      item: SampleWebsiteListItem | SampleWebsiteDraftValues;
      message: string;
      fieldErrors?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values: SampleWebsiteDraftValues;
      fieldErrors?: SampleWebsiteFieldErrors;
      formError?: string;
      retryable?: boolean;
      item?: never;
      message?: never;
    };

export type PublishSampleWebsiteResult =
  | {
      success: true;
      draft: SampleWebsiteDraftValues;
      publishedItem: PublicSampleWebsite | null;
      message: string;
      fieldErrors?: never;
      blockers?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      draft: SampleWebsiteDraftValues;
      fieldErrors?: SampleWebsiteFieldErrors;
      blockers?: SampleWebsitePublishBlocker[];
      formError?: string;
      retryable?: boolean;
      publishedItem?: never;
      message?: never;
    };

export type ArchiveSampleWebsiteResult =
  | {
      success: true;
      values: SampleWebsiteDraftValues;
      message: string;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values?: SampleWebsiteDraftValues;
      formError?: string;
      retryable?: boolean;
      message?: never;
    };

export type UpdateSampleWebsiteOrderResult =
  | {
      success: true;
      message: string;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      formError: string;
      retryable?: boolean;
      message?: never;
    };

export interface SampleWebsiteMutationOptions {
  actorUserId: string;
  now?: Date;
  recordRevisionFn?: (input: import("@server/revisions/revisions.types").RecordRevisionInput) => Promise<unknown>;
}
