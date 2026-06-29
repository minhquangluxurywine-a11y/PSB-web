import type {
  RevisionSnapshot,
  RevisionSnapshotPayload,
  RecordRevisionInput,
} from "@server/revisions/revisions.types";

export const SERVICE_PACKAGE_VISIBILITIES = [
  "draft",
  "visible",
  "hidden",
  "archived",
] as const;

export type ServicePackageVisibility =
  (typeof SERVICE_PACKAGE_VISIBILITIES)[number];

export type ServicePackageStatusVariant =
  | "danger"
  | "info"
  | "neutral"
  | "success"
  | "warning";

export const COMPARISON_TABLE_KEYS = ["full", "quick"] as const;

export type ComparisonTableKey = (typeof COMPARISON_TABLE_KEYS)[number];

export interface ServicePackageDraftRow {
  id: string;
  name: string | null;
  price: string | null;
  audience: string | null;
  description: string | null;
  features: string[];
  isFeatured: boolean;
  ctaLabel: string | null;
  ctaHref: string | null;
  visibility: ServicePackageVisibility | string;
  displayOrder: number;
  updatedByUserId: string | null;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
}

export interface PublishedServicePackageRow {
  id: string;
  name: string;
  price: string;
  audience: string;
  description: string;
  features: string[];
  isFeatured: boolean;
  ctaLabel: string;
  ctaHref: string;
  visibility: ServicePackageVisibility | string;
  displayOrder: number;
  publishedByUserId: string | null;
  publishedAt: Date;
}

export interface ServicePackageDraftValues {
  id?: string;
  name: string;
  price: string;
  audience: string;
  description: string;
  featuresText: string;
  features: string[];
  isFeatured: boolean;
  ctaLabel: string;
  ctaHref: string;
  visibility: ServicePackageVisibility;
  displayOrder: number;
}

export interface ServicePackageListItem extends ServicePackageDraftValues {
  id: string;
  statusLabel: string;
  statusVariant: ServicePackageStatusVariant;
  lifecycleLabel: string;
  lifecycleVariant: ServicePackageStatusVariant;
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

export interface PublicServicePackage {
  id?: string;
  name: string;
  price: string;
  audience: string;
  description: string;
  features: string[];
  highlighted?: boolean;
  isFeatured?: boolean;
  ctaLabel?: string;
  ctaHref?: string;
}

export interface PublishedServicePackagesModel {
  source: "fallback" | "published";
  packages: PublicServicePackage[];
}

export interface ComparisonTableConfigRow {
  tableKey: ComparisonTableKey | string;
  title: string | null;
  selectedPackageIds: string[];
  updatedByUserId: string | null;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
}

export interface ComparisonTableDraftRow {
  id: string;
  tableKey: ComparisonTableKey | string;
  label: string | null;
  values: Record<string, string>;
  visibility: ServicePackageVisibility | string;
  displayOrder: number;
  updatedByUserId: string | null;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
}

export interface PublishedComparisonTableRow {
  tableKey: ComparisonTableKey | string;
  title: string;
  selectedPackageIds: string[];
  headers: string[];
  rows: PublishedComparisonTableSnapshotRow[];
  publishedByUserId: string | null;
  publishedAt: Date;
}

export interface PublishedComparisonTableSnapshotRow {
  id: string;
  label: string;
  values: string[];
}

export interface PublicComparisonTableRow {
  label: string;
  values: string[];
}

export interface PublishedComparisonTableModel {
  source: "fallback" | "published";
  tableKey: ComparisonTableKey;
  title: string;
  headers: string[];
  rows: PublicComparisonTableRow[];
}

export interface ComparisonTableDraftValues {
  tableKey: ComparisonTableKey;
  title: string;
  selectedPackageIds: string[];
  rows: ComparisonTableRowDraftValues[];
}

export interface ComparisonTableRowDraftValues {
  id?: string;
  label: string;
  values: Record<string, string>;
  visibility: ServicePackageVisibility;
  displayOrder: number;
}

export interface ComparisonPackageOption {
  id: string;
  name: string;
  visibility: ServicePackageVisibility;
  displayOrder: number;
  statusLabel: string;
  statusVariant: ServicePackageStatusVariant;
  publishedAt: Date | null;
}

export interface ComparisonTableAdminModel extends ComparisonTableDraftValues {
  label: string;
  publicSurface: string;
  lifecycleLabel: string;
  lifecycleVariant: ServicePackageStatusVariant;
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
  packageOptions: ComparisonPackageOption[];
  selectedPackageWarnings: string[];
}

export interface ServicePackagePublishBlocker {
  id: string;
  label: string;
  field: keyof ServicePackageFieldErrors;
  targetId: string;
  message: string;
  level: "blocker";
}

export type ServicePackageFieldErrors = Partial<
  Record<
    | "name"
    | "price"
    | "audience"
    | "description"
    | "featuresText"
    | "ctaLabel"
    | "ctaHref"
    | "visibility"
    | "displayOrder",
    string
  >
>;

export interface ServicePackageMutationOptions {
  actorUserId: string;
  dbClient?: never;
  now?: Date;
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>;
}

export interface ComparisonTableMutationOptions {
  actorUserId: string;
  dbClient?: never;
  now?: Date;
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>;
}

export interface SaveServicePackageDraftResult {
  success: boolean;
  values: ServicePackageDraftValues;
  fieldErrors?: ServicePackageFieldErrors;
  formError?: string;
  retryable?: boolean;
  message?: string;
}

export interface PublishServicePackageResult {
  success: boolean;
  draft: ServicePackageDraftValues;
  publishedValues?: PublicServicePackage;
  blockers?: ServicePackagePublishBlocker[];
  fieldErrors?: ServicePackageFieldErrors;
  formError?: string;
  retryable?: boolean;
  message?: string;
}

export interface ArchiveServicePackageResult {
  success: boolean;
  values?: ServicePackageDraftValues;
  formError?: string;
  retryable?: boolean;
  message?: string;
}

export interface UpdateServicePackageOrderResult {
  success: boolean;
  formError?: string;
  retryable?: boolean;
  message?: string;
}

export type ComparisonTableFieldErrors = Partial<
  Record<"tableKey" | "title" | "selectedPackageIds" | "rows", string>
>;

export interface ComparisonTablePublishBlocker {
  id: string;
  label: string;
  field: keyof ComparisonTableFieldErrors | "row";
  targetId: string;
  message: string;
  level: "blocker";
}

export interface SaveComparisonTableDraftResult {
  success: boolean;
  values: ComparisonTableDraftValues;
  fieldErrors?: ComparisonTableFieldErrors;
  formError?: string;
  retryable?: boolean;
  message?: string;
}

export interface PublishComparisonTableResult {
  success: boolean;
  draft: ComparisonTableDraftValues;
  publishedTable?: PublishedComparisonTableModel;
  blockers?: ComparisonTablePublishBlocker[];
  fieldErrors?: ComparisonTableFieldErrors;
  formError?: string;
  retryable?: boolean;
  message?: string;
}

export interface ArchiveComparisonRowResult {
  success: boolean;
  values?: ComparisonTableDraftValues;
  formError?: string;
  retryable?: boolean;
  message?: string;
}

export interface UpdateComparisonRowOrderResult {
  success: boolean;
  values?: ComparisonTableDraftValues;
  formError?: string;
  retryable?: boolean;
  message?: string;
}

export type ServicePackageRevisionSnapshot = RevisionSnapshot;
export type ServicePackageRevisionSnapshotPayload = RevisionSnapshotPayload;
export type ComparisonTableRevisionSnapshot = RevisionSnapshot;
export type ComparisonTableRevisionSnapshotPayload = RevisionSnapshotPayload;
