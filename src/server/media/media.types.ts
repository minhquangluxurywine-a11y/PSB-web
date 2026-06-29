import type {
  MediaAssetStatus,
  MediaLibraryFilters,
  MediaReferenceKind,
} from "./schemas";

export interface MediaReferenceFormValues {
  label: string;
  reference: string;
  altText: string;
}

export type MediaReferenceFieldErrors = Partial<
  Record<keyof MediaReferenceFormValues, string>
>;

export interface MediaAssetListItem {
  id: string;
  label: string;
  reference: string;
  fileName: string;
  storageKey: string;
  publicPath: string;
  mediaKind: MediaReferenceKind;
  extension: string;
  mimeType: string;
  byteSize: number | null;
  byteSizeLabel: string;
  originalFileName: string;
  altText: string;
  status: MediaAssetStatus;
  updatedAt: Date;
  updatedAtLabel: string;
  createdAt: Date | null;
  createdAtLabel: string;
}

export type CreateMediaReferenceResult =
  | {
      success: true;
      values: MediaReferenceFormValues;
      item: MediaAssetListItem;
      message: string;
    }
  | {
      success: false;
      values: MediaReferenceFormValues;
      fieldErrors?: MediaReferenceFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export interface MediaUploadFormValues {
  label: string;
  altText: string;
  fileName: string;
}

export type MediaUploadFieldErrors = Partial<
  Record<keyof MediaUploadFormValues | "file", string>
>;

export type UploadMediaAssetResult =
  | {
      success: true;
      values: MediaUploadFormValues;
      item: MediaAssetListItem;
      message: string;
    }
  | {
      success: false;
      values: MediaUploadFormValues;
      fieldErrors?: MediaUploadFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export interface MediaMetadataFormValues {
  id: string;
  label: string;
  altText: string;
}

export type MediaMetadataFieldErrors = Partial<
  Record<keyof MediaMetadataFormValues, string>
>;

export type UpdateMediaAssetMetadataResult =
  | {
      success: true;
      values: MediaMetadataFormValues;
      item: MediaAssetListItem;
      message: string;
    }
  | {
      success: false;
      values: MediaMetadataFormValues;
      fieldErrors?: MediaMetadataFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export interface MediaDeleteFormValues {
  id: string;
  confirmation: string;
}

export type MediaDeleteFieldErrors = Partial<
  Record<keyof MediaDeleteFormValues, string>
>;

export type MediaUsageSource = "published" | "draft";

export interface MediaUsageLocation {
  source: MediaUsageSource;
  entityType:
    | "page_content"
    | "knowledge_article"
    | "sample_website"
    | "team_member"
    | "free_resource";
  entityId: string;
  entityLabel: string;
  fieldLabel: string;
}

export interface MediaUsageSummary {
  hasPublishedUsage: boolean;
  hasDraftUsage: boolean;
  deleteBlocked: boolean;
  publishedLabels: string[];
  draftLabels: string[];
}

export type DeleteMediaAssetResult =
  | {
      success: true;
      values: MediaDeleteFormValues;
      message: string;
    }
  | {
      success: false;
      values: MediaDeleteFormValues;
      fieldErrors?: MediaDeleteFieldErrors;
      formError?: string;
      retryable?: boolean;
      blockedByUsage?: boolean;
      usageLocations?: MediaUsageLocation[];
      usageSummary?: MediaUsageSummary;
    };

export interface MediaAssetListPage {
  items: MediaAssetListItem[];
  filters: MediaLibraryFilters;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}
