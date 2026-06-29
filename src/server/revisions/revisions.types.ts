import type {
  RevisionSnapshot,
  RevisionSnapshotPayload,
} from "@db/schema/revisions";

export const REVISION_ENTITY_TYPES = [
  "global_settings",
  "page_content",
  "service_package",
  "comparison_table",
  "sample_website",
  "knowledge_article",
  "faq",
  "free_resource",
  "media_asset",
  "team_member",
  "timeline_milestone",
] as const;

export type RevisionEntityType = (typeof REVISION_ENTITY_TYPES)[number];

export const CONTENT_REVISION_ENTITY_TYPES = [
  "page_content",
  "service_package",
  "comparison_table",
  "sample_website",
  "knowledge_article",
  "faq",
  "free_resource",
  "media_asset",
  "team_member",
  "timeline_milestone",
] as const satisfies readonly RevisionEntityType[];

export const REVISION_CHANGE_TYPES = [
  "created",
  "updated",
  "draft_saved",
  "published",
  "hidden",
  "unhidden",
  "archived",
  "restored",
] as const;

export type RevisionChangeType = (typeof REVISION_CHANGE_TYPES)[number];

export type { RevisionSnapshot, RevisionSnapshotPayload };

export interface RecordRevisionInput {
  id?: string;
  entityType: RevisionEntityType;
  entityId: string;
  entityLabel: string;
  changeType: RevisionChangeType;
  actorUserId: string;
  previousSnapshot: RevisionSnapshot;
  newSnapshot: RevisionSnapshotPayload;
  createdAt?: Date;
}

export interface RevisionListItem {
  id: string;
  entityType: RevisionEntityType;
  entityId: string;
  entityLabel: string;
  changeType: RevisionChangeType;
  createdAt: Date;
  createdAtLabel: string;
  createdByUserId: string | null;
  createdByEmail: string | null;
  createdByName: string | null;
}

export interface RevisionDetail extends RevisionListItem {
  previousSnapshot: RevisionSnapshot;
  newSnapshot: RevisionSnapshotPayload;
}

export const REVISION_RESTORE_TARGETS = ["draft", "published"] as const;

export type RevisionRestoreTarget = (typeof REVISION_RESTORE_TARGETS)[number];

export const RESTORABLE_REVISION_ENTITY_TYPES = [
  "global_settings",
  "page_content",
  "service_package",
  "comparison_table",
  "sample_website",
  "knowledge_article",
  "faq",
  "free_resource",
  "media_asset",
  "team_member",
  "timeline_milestone",
] as const satisfies readonly RevisionEntityType[];

export type RestorableRevisionEntityType =
  (typeof RESTORABLE_REVISION_ENTITY_TYPES)[number];

export type RevisionDiffStatus = "added" | "removed" | "changed" | "unchanged";

export interface RevisionDiffItem {
  path: string;
  beforeValue: unknown;
  afterValue: unknown;
  beforeLabel: string;
  afterLabel: string;
  status: RevisionDiffStatus;
}

export interface RevisionRestoreValues {
  id: string;
  targetState?: RevisionRestoreTarget;
  confirmation: string;
}

export interface RevisionRestoreResult {
  success: boolean;
  values: RevisionRestoreValues;
  fieldErrors?: Partial<Record<keyof RevisionRestoreValues, string>>;
  formError?: string;
  retryable?: boolean;
  blocked?: boolean;
  message?: string;
  revisionId?: string;
  targetLabel?: string;
}
