import type {
  RevisionSnapshot,
  RevisionSnapshotPayload,
} from "@server/revisions/revisions.types";

export const TEAM_TIMELINE_VISIBILITIES = [
  "draft",
  "visible",
  "hidden",
  "archived",
] as const;

export type TeamTimelineVisibility =
  (typeof TEAM_TIMELINE_VISIBILITIES)[number];
export type TeamTimelineStatusVariant =
  | "danger"
  | "info"
  | "neutral"
  | "success"
  | "warning";

export interface TeamMemberDraftValues {
  id?: string;
  name: string;
  roleTitle: string;
  imageRef: string;
  expertise: string[];
  shortDescription: string;
  visibility: TeamTimelineVisibility;
  displayOrder: number;
}

export type TeamMemberDraftFormValues = Omit<
  TeamMemberDraftValues,
  "displayOrder"
> & {
  displayOrder: number | string;
  expertiseInput?: string;
};

export interface TimelineMilestoneDraftValues {
  id?: string;
  periodLabel: string;
  title: string;
  description: string;
  visibility: TeamTimelineVisibility;
  displayOrder: number;
}

export type TimelineMilestoneDraftFormValues = Omit<
  TimelineMilestoneDraftValues,
  "displayOrder"
> & {
  displayOrder: number | string;
};

export interface TeamMemberDraftJoinRow {
  id: string;
  name: string;
  roleTitle: string;
  imageRef: string | null;
  expertise: string[];
  shortDescription: string;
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
}

export interface PublishedTeamMemberJoinRow {
  id: string;
  name: string;
  roleTitle: string;
  imageRef: string | null;
  expertise: string[];
  shortDescription: string;
  visibility: string;
  displayOrder: number;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date;
}

export interface TimelineMilestoneDraftJoinRow {
  id: string;
  periodLabel: string;
  title: string;
  description: string;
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
}

export interface PublishedTimelineMilestoneJoinRow {
  id: string;
  periodLabel: string;
  title: string;
  description: string;
  visibility: string;
  displayOrder: number;
  publishedByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date;
}

export type TeamMemberFieldErrors = Partial<
  Record<keyof TeamMemberDraftValues, string>
>;
export type TimelineMilestoneFieldErrors = Partial<
  Record<keyof TimelineMilestoneDraftValues, string>
>;

export interface TeamTimelinePublishBlocker<Field extends string = string> {
  id: string;
  field: Field;
  label: string;
  message: string;
  level: "blocker";
  targetId: string;
}

export interface TeamMemberListItem extends TeamMemberDraftValues {
  id: string;
  statusLabel: string;
  statusVariant: TeamTimelineStatusVariant;
  lifecycleLabel: string;
  lifecycleVariant: TeamTimelineStatusVariant;
  expertiseSummary: string;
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

export interface TimelineMilestoneListItem extends TimelineMilestoneDraftValues {
  id: string;
  statusLabel: string;
  statusVariant: TeamTimelineStatusVariant;
  lifecycleLabel: string;
  lifecycleVariant: TeamTimelineStatusVariant;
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

export interface TeamTimelineAdminModel {
  teamMembers: TeamMemberListItem[];
  timelineMilestones: TimelineMilestoneListItem[];
}

export interface PublicTeamMember {
  name: string;
  roleTitle: string;
  imageRef: string;
  expertise: string[];
  shortDescription: string;
}

export interface PublicTimelineMilestone {
  periodLabel: string;
  title: string;
  description: string;
}

export interface PublishedTeamMembersModel {
  source: "published" | "fallback";
  items: PublicTeamMember[];
}

export interface PublishedTimelineMilestonesModel {
  source: "published" | "fallback";
  items: PublicTimelineMilestone[];
}

export type TeamTimelineRevisionSnapshot = RevisionSnapshot;
export type TeamTimelineRevisionSnapshotPayload = RevisionSnapshotPayload;

export type SaveTeamMemberDraftResult =
  | {
      success: true;
      values: TeamMemberDraftValues;
      item: TeamMemberListItem | TeamMemberDraftValues;
      message: string;
      fieldErrors?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values: TeamMemberDraftValues;
      fieldErrors?: TeamMemberFieldErrors;
      formError?: string;
      retryable?: boolean;
      item?: never;
      message?: never;
    };

export type PublishTeamMemberResult =
  | {
      success: true;
      draft: TeamMemberDraftValues;
      publishedItems: PublicTeamMember[];
      message: string;
      fieldErrors?: never;
      blockers?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      draft: TeamMemberDraftValues;
      fieldErrors?: TeamMemberFieldErrors;
      blockers?: TeamTimelinePublishBlocker<keyof TeamMemberFieldErrors>[];
      formError?: string;
      retryable?: boolean;
      publishedItems?: never;
      message?: never;
    };

export type TeamMemberVisibilityResult =
  | {
      success: true;
      values: TeamMemberDraftValues;
      message: string;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values?: TeamMemberDraftValues;
      formError?: string;
      retryable?: boolean;
      message?: never;
    };

export type HideTeamMemberResult = TeamMemberVisibilityResult;
export type ArchiveTeamMemberResult = TeamMemberVisibilityResult;
export type UnhideTeamMemberResult = TeamMemberVisibilityResult;

export type SaveTimelineMilestoneDraftResult =
  | {
      success: true;
      values: TimelineMilestoneDraftValues;
      item: TimelineMilestoneListItem | TimelineMilestoneDraftValues;
      message: string;
      fieldErrors?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values: TimelineMilestoneDraftValues;
      fieldErrors?: TimelineMilestoneFieldErrors;
      formError?: string;
      retryable?: boolean;
      item?: never;
      message?: never;
    };

export type PublishTimelineMilestoneResult =
  | {
      success: true;
      draft: TimelineMilestoneDraftValues;
      publishedItems: PublicTimelineMilestone[];
      message: string;
      fieldErrors?: never;
      blockers?: never;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      draft: TimelineMilestoneDraftValues;
      fieldErrors?: TimelineMilestoneFieldErrors;
      blockers?: TeamTimelinePublishBlocker<keyof TimelineMilestoneFieldErrors>[];
      formError?: string;
      retryable?: boolean;
      publishedItems?: never;
      message?: never;
    };

export type TimelineMilestoneVisibilityResult =
  | {
      success: true;
      values: TimelineMilestoneDraftValues;
      message: string;
      formError?: never;
      retryable?: never;
    }
  | {
      success: false;
      values?: TimelineMilestoneDraftValues;
      formError?: string;
      retryable?: boolean;
      message?: never;
    };

export type HideTimelineMilestoneResult = TimelineMilestoneVisibilityResult;
export type ArchiveTimelineMilestoneResult = TimelineMilestoneVisibilityResult;
export type UnhideTimelineMilestoneResult = TimelineMilestoneVisibilityResult;

export interface TeamTimelineMutationOptions {
  actorUserId: string;
  now?: Date;
  recordRevisionFn?: (
    input: import("@server/revisions/revisions.types").RecordRevisionInput,
  ) => Promise<unknown>;
}
