import type { ComparisonTableKey } from "@server/pricing/pricing.types";

export type CommercialPublishTargetType =
  | "service_package"
  | "comparison_table"
  | "sample_website";

export type CommercialStatusVariant =
  | "danger"
  | "info"
  | "neutral"
  | "success"
  | "warning";

export interface CommercialPublishOverviewTarget {
  targetType: CommercialPublishTargetType;
  id: string;
  label: string;
  lifecycleLabel: string;
  lifecycleVariant: CommercialStatusVariant;
  statusLabel?: string;
  statusVariant?: CommercialStatusVariant;
  updatedAt: Date | null;
  updatedAtLabel: string;
  updatedByLabel: string | null;
  publishedAt: Date | null;
  publishedAtLabel: string;
  publishedByLabel: string | null;
  publicSurfaces: string[];
  adminHref: string;
}

export interface CommercialPublishOverview {
  targets: CommercialPublishOverviewTarget[];
  groups: {
    packages: CommercialPublishOverviewTarget[];
    comparisonTables: CommercialPublishOverviewTarget[];
    samples: CommercialPublishOverviewTarget[];
  };
  counts: {
    packages: number;
    comparisonTables: number;
    samples: number;
    total: number;
  };
}

export interface CommercialPublishBlocker {
  id?: string;
  label: string;
  message: string;
  targetId?: string;
  publicSurfaces: string[];
}

export interface CommercialPublishTargetResult {
  targetType: CommercialPublishTargetType;
  id: string;
  label: string;
  publicSurfaces: string[];
  success: boolean;
  skipped?: boolean;
  message?: string;
  formError?: string;
  blockers?: CommercialPublishBlocker[];
  retryable?: boolean;
  publishedAtLabel?: string;
  publishedByLabel?: string | null;
}

export interface PublishCommercialContentResult {
  success: boolean;
  partial: boolean;
  message: string;
  formError?: string;
  targets: CommercialPublishTargetResult[];
}

export interface CommercialPublishSelection {
  packageIds: string[];
  comparisonTableKeys: ComparisonTableKey[];
  sampleIds: string[];
}

export type CommercialComparisonTableKey = ComparisonTableKey;
