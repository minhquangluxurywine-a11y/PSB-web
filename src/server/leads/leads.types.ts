export const LEAD_STATUSES = [
  "new",
  "contacted",
  "consulting",
  "won",
  "unqualified",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type LeadStatusReadValue = LeadStatus | "unsupported";
export type LeadStatusFilter = LeadStatus | "all";
export type LeadStatusVariant =
  | "danger"
  | "info"
  | "neutral"
  | "success"
  | "warning";

export interface LeadStatusPresentation {
  label: string;
  variant: LeadStatusVariant;
  unsupported?: boolean;
}

export interface LeadListRow {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  source: string;
  status: string;
  field: string | null;
  budget: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface LeadDetailRow extends LeadListRow {
  submittedPayload: unknown;
}

export type LeadRow = LeadDetailRow;

export interface LeadListFilters {
  status?: LeadStatusFilter | null;
  queue?: string | null;
  source?: string | null;
  field?: string | null;
  budget?: string | null;
  createdFrom?: string | null;
  createdTo?: string | null;
  search?: string | null;
  page?: number;
  limit?: number;
}

export interface LeadListItem {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  source: string;
  status: LeadStatusReadValue;
  statusLabel: string;
  statusVariant: LeadStatusVariant;
  field: string;
  budget: string;
  createdAt: Date;
  createdAtLabel: string;
  detailHref: string;
}

export interface LeadListPage {
  items: LeadListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface LeadFilterOptions {
  sources: string[];
  fields: string[];
  budgets: string[];
}

export interface LeadSubmittedPayloadEntry {
  key: string;
  label: string;
  value: string;
}

export interface LeadDetailNote {
  id: string;
  body: string;
  authorLabel: string;
  createdByUserId: string | null;
  createdAt: Date;
  createdAtLabel: string;
  updatedAt: Date;
  updatedAtLabel: string;
  wasEdited: boolean;
}

export interface LeadStatusHistoryEntry {
  id: string;
  previousStatus: LeadStatusReadValue | null;
  previousStatusLabel: string;
  newStatus: LeadStatusReadValue;
  newStatusLabel: string;
  authorLabel: string;
  createdAt: Date;
  createdAtLabel: string;
}

export interface LeadDetail {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  source: string;
  status: LeadStatusReadValue;
  statusLabel: string;
  statusVariant: LeadStatusVariant;
  field: string;
  budget: string;
  createdAt: Date;
  createdAtLabel: string;
  updatedAt: Date;
  updatedAtLabel: string;
  submittedPayloadEntries: LeadSubmittedPayloadEntry[];
  notes: LeadDetailNote[];
  statusHistory: LeadStatusHistoryEntry[];
}

export interface UpdateLeadStatusValues {
  leadId: string;
  previousStatus: LeadStatus;
  status: LeadStatus;
}

export type UpdateLeadStatusFieldErrors = Partial<
  Record<keyof UpdateLeadStatusValues, string>
>;

export interface UpdateLeadStatusResult {
  success: boolean;
  leadId: string;
  status: LeadStatusReadValue;
  statusLabel: string;
  previousStatus?: LeadStatusReadValue;
  previousStatusLabel?: string;
  changed?: boolean;
  message?: string;
  fieldErrors?: UpdateLeadStatusFieldErrors;
  formError?: string;
  retryable?: boolean;
}

export interface LeadNoteValues {
  leadId: string;
  noteId?: string;
  body: string;
}

export type LeadNoteFieldErrors = Partial<Record<keyof LeadNoteValues, string>>;

export interface SaveLeadNoteResult {
  success: boolean;
  values: LeadNoteValues;
  noteId?: string;
  message?: string;
  fieldErrors?: LeadNoteFieldErrors;
  formError?: string;
  retryable?: boolean;
}

export interface FreeResourceLeadValues {
  resourceId: string;
  fullName: string;
  phone: string;
  email: string;
  field: string;
  budget: string;
  goal: string;
}

export type FreeResourceLeadFieldErrors = Partial<
  Record<keyof FreeResourceLeadValues, string>
>;

export type CreateFreeResourceLeadResult =
  | {
      success: true;
      values: FreeResourceLeadValues;
      resourceId: string;
      resourceName: string;
      downloadUrl: string;
      message: string;
      fieldErrors?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values: FreeResourceLeadValues;
      fieldErrors?: FreeResourceLeadFieldErrors;
      formError?: string;
      retryable?: boolean;
      resourceId?: string;
      resourceName?: never;
      downloadUrl?: never;
      message?: never;
    };
