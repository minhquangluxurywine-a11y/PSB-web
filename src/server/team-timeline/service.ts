import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@db/client";
import { user } from "@db/schema/auth";
import {
  publishedTeamMembers,
  publishedTimelineMilestones,
  teamMembers,
  timelineMilestones,
} from "@db/schema/team-timeline";
import type { RecordRevisionInput } from "@server/revisions/revisions.types";
import { recordRevision } from "@server/revisions/service";
import { getTeamTimelineVisibilityPresentation } from "./queries";
import type {
  ArchiveTeamMemberResult,
  ArchiveTimelineMilestoneResult,
  HideTeamMemberResult,
  HideTimelineMilestoneResult,
  PublishedTeamMemberJoinRow,
  PublishedTimelineMilestoneJoinRow,
  PublicTeamMember,
  PublicTimelineMilestone,
  PublishTeamMemberResult,
  PublishTimelineMilestoneResult,
  SaveTeamMemberDraftResult,
  SaveTimelineMilestoneDraftResult,
  TeamMemberDraftJoinRow,
  TeamMemberDraftValues,
  TeamMemberFieldErrors,
  TeamMemberListItem,
  TeamMemberVisibilityResult,
  TeamTimelineMutationOptions,
  TeamTimelinePublishBlocker,
  TeamTimelineRevisionSnapshot,
  TeamTimelineRevisionSnapshotPayload,
  TeamTimelineVisibility,
  TimelineMilestoneDraftJoinRow,
  TimelineMilestoneDraftValues,
  TimelineMilestoneFieldErrors,
  TimelineMilestoneListItem,
  TimelineMilestoneVisibilityResult,
  UnhideTeamMemberResult,
  UnhideTimelineMilestoneResult,
} from "./team-timeline.types";
import type {
  ArchiveTeamMemberInput,
  ArchiveTimelineMilestoneInput,
  HideTeamMemberInput,
  HideTimelineMilestoneInput,
  PublishTeamMemberInput,
  PublishTimelineMilestoneInput,
  SaveTeamMemberDraftInput,
  SaveTimelineMilestoneDraftInput,
  UnhideTeamMemberInput,
  UnhideTimelineMilestoneInput,
} from "./schemas";
import {
  isTeamTimelineVisibility,
  saveTeamMemberDraftSchema,
  saveTimelineMilestoneDraftSchema,
} from "./schemas";

type TeamTimelineSelectClient = Pick<typeof db, "select">;
type TeamTimelineInsertClient = Pick<typeof db, "insert">;
type TeamTimelineUpdateClient = Pick<typeof db, "update">;
type TeamTimelineWriteClient = TeamTimelineSelectClient &
  TeamTimelineInsertClient &
  TeamTimelineUpdateClient;

interface TeamTimelineServiceOptions
  extends Omit<TeamTimelineMutationOptions, "dbClient"> {
  dbClient?: TeamTimelineWriteClient;
}

const saveTeamFailureMessage = "Chua luu duoc team member. Thu lai.";
const publishTeamFailureMessage = "Chua publish duoc team member. Thu lai.";
const hideTeamFailureMessage = "Chua an duoc team member. Thu lai.";
const archiveTeamFailureMessage = "Chua luu tru duoc team member. Thu lai.";
const unhideTeamFailureMessage = "Chua hien lai duoc team member. Thu lai.";
const saveTimelineFailureMessage = "Chua luu duoc timeline milestone. Thu lai.";
const publishTimelineFailureMessage =
  "Chua publish duoc timeline milestone. Thu lai.";
const hideTimelineFailureMessage = "Chua an duoc timeline milestone. Thu lai.";
const archiveTimelineFailureMessage =
  "Chua luu tru duoc timeline milestone. Thu lai.";
const unhideTimelineFailureMessage =
  "Chua hien lai duoc timeline milestone. Thu lai.";
const publishBlockedMessage =
  "Chua the publish. Kiem tra cac truong bat buoc.";

const teamUpdatedByUser = alias(user, "team_service_updated_by_user");
const teamPublishedByUser = alias(user, "team_service_published_by_user");
const timelineUpdatedByUser = alias(user, "timeline_service_updated_by_user");
const timelinePublishedByUser = alias(user, "timeline_service_published_by_user");

async function withTeamTimelineWrite<T>(
  operation: (database: TeamTimelineWriteClient) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psb-team-timeline'))`);

    return operation(tx);
  });
}

function normalizeText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function trimToNull(value: string | null | undefined) {
  const normalized = normalizeText(value);

  return normalized || null;
}

function normalizeExpertise(value: unknown) {
  return Array.isArray(value)
    ? [...new Set(value.map((item) => String(item).trim()).filter(Boolean))]
    : [];
}

function normalizeVisibility(value: string): TeamTimelineVisibility {
  return isTeamTimelineVisibility(value) ? value : "draft";
}

function toSnapshotDate(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function getTeamEntityLabel(values: Pick<TeamMemberDraftValues, "name" | "id">) {
  return values.name.trim() || values.id || "Team member chua dat ten";
}

function getTimelineEntityLabel(
  values: Pick<TimelineMilestoneDraftValues, "title" | "periodLabel" | "id">,
) {
  return (
    values.title.trim() ||
    values.periodLabel.trim() ||
    values.id ||
    "Timeline milestone chua dat tieu de"
  );
}

function toTeamDraftValues(
  input: SaveTeamMemberDraftInput,
  id = input.id ?? randomUUID(),
): TeamMemberDraftValues {
  return {
    id,
    name: input.name.trim(),
    roleTitle: input.roleTitle.trim(),
    imageRef: input.imageRef.trim(),
    expertise: normalizeExpertise(input.expertise),
    shortDescription: input.shortDescription.trim(),
    visibility: input.visibility,
    displayOrder: input.displayOrder,
  };
}

function toTimelineDraftValues(
  input: SaveTimelineMilestoneDraftInput,
  id = input.id ?? randomUUID(),
): TimelineMilestoneDraftValues {
  return {
    id,
    periodLabel: input.periodLabel.trim(),
    title: input.title.trim(),
    description: input.description.trim(),
    visibility: input.visibility,
    displayOrder: input.displayOrder,
  };
}

function teamRowToDraftValues(
  row: TeamMemberDraftJoinRow | undefined,
): TeamMemberDraftValues | null {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: normalizeText(row.name),
    roleTitle: normalizeText(row.roleTitle),
    imageRef: normalizeText(row.imageRef),
    expertise: normalizeExpertise(row.expertise),
    shortDescription: normalizeText(row.shortDescription),
    visibility: normalizeVisibility(row.visibility),
    displayOrder: row.displayOrder,
  };
}

function timelineRowToDraftValues(
  row: TimelineMilestoneDraftJoinRow | undefined,
): TimelineMilestoneDraftValues | null {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    periodLabel: normalizeText(row.periodLabel),
    title: normalizeText(row.title),
    description: normalizeText(row.description),
    visibility: normalizeVisibility(row.visibility),
    displayOrder: row.displayOrder,
  };
}

function getTeamDraftInsertValues(
  values: TeamMemberDraftValues,
  actorUserId: string,
  updatedAt: Date,
) {
  return {
    id: values.id!,
    name: values.name.trim(),
    roleTitle: values.roleTitle.trim(),
    imageRef: trimToNull(values.imageRef),
    expertise: normalizeExpertise(values.expertise),
    shortDescription: values.shortDescription.trim(),
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedByUserId: actorUserId,
    updatedAt,
  };
}

function getTeamDraftConflictSet(
  values: ReturnType<typeof getTeamDraftInsertValues>,
) {
  return {
    name: values.name,
    roleTitle: values.roleTitle,
    imageRef: values.imageRef,
    expertise: values.expertise,
    shortDescription: values.shortDescription,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedByUserId: values.updatedByUserId,
    updatedAt: values.updatedAt,
  };
}

function getTimelineDraftInsertValues(
  values: TimelineMilestoneDraftValues,
  actorUserId: string,
  updatedAt: Date,
) {
  return {
    id: values.id!,
    periodLabel: values.periodLabel.trim(),
    title: values.title.trim(),
    description: values.description.trim(),
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedByUserId: actorUserId,
    updatedAt,
  };
}

function getTimelineDraftConflictSet(
  values: ReturnType<typeof getTimelineDraftInsertValues>,
) {
  return {
    periodLabel: values.periodLabel,
    title: values.title,
    description: values.description,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedByUserId: values.updatedByUserId,
    updatedAt: values.updatedAt,
  };
}

function getPublishedTeamValues(
  draft: TeamMemberDraftValues,
  actorUserId: string,
  publishedAt: Date,
) {
  return {
    id: draft.id!,
    name: draft.name.trim(),
    roleTitle: draft.roleTitle.trim(),
    imageRef: trimToNull(draft.imageRef),
    expertise: normalizeExpertise(draft.expertise),
    shortDescription: draft.shortDescription.trim(),
    visibility: draft.visibility,
    displayOrder: draft.displayOrder,
    publishedByUserId: actorUserId,
    updatedAt: publishedAt,
    publishedAt,
  };
}

function getPublishedTeamConflictSet(
  values: ReturnType<typeof getPublishedTeamValues>,
) {
  return {
    name: values.name,
    roleTitle: values.roleTitle,
    imageRef: values.imageRef,
    expertise: values.expertise,
    shortDescription: values.shortDescription,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    publishedByUserId: values.publishedByUserId,
    updatedAt: values.updatedAt,
    publishedAt: values.publishedAt,
  };
}

function getPublishedTimelineValues(
  draft: TimelineMilestoneDraftValues,
  actorUserId: string,
  publishedAt: Date,
) {
  return {
    id: draft.id!,
    periodLabel: draft.periodLabel.trim(),
    title: draft.title.trim(),
    description: draft.description.trim(),
    visibility: draft.visibility,
    displayOrder: draft.displayOrder,
    publishedByUserId: actorUserId,
    updatedAt: publishedAt,
    publishedAt,
  };
}

function getPublishedTimelineConflictSet(
  values: ReturnType<typeof getPublishedTimelineValues>,
) {
  return {
    periodLabel: values.periodLabel,
    title: values.title,
    description: values.description,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    publishedByUserId: values.publishedByUserId,
    updatedAt: values.updatedAt,
    publishedAt: values.publishedAt,
  };
}

function selectDraftTeamRows(dbClient: TeamTimelineSelectClient, id: string) {
  return dbClient
    .select({
      id: teamMembers.id,
      name: teamMembers.name,
      roleTitle: teamMembers.roleTitle,
      imageRef: teamMembers.imageRef,
      expertise: teamMembers.expertise,
      shortDescription: teamMembers.shortDescription,
      visibility: teamMembers.visibility,
      displayOrder: teamMembers.displayOrder,
      updatedByUserId: teamMembers.updatedByUserId,
      publishedByUserId: teamMembers.publishedByUserId,
      createdAt: teamMembers.createdAt,
      updatedAt: teamMembers.updatedAt,
      publishedAt: teamMembers.publishedAt,
      updatedByEmail: teamUpdatedByUser.email,
      updatedByName: teamUpdatedByUser.name,
      publishedByEmail: teamPublishedByUser.email,
      publishedByName: teamPublishedByUser.name,
    })
    .from(teamMembers)
    .leftJoin(teamUpdatedByUser, eq(teamMembers.updatedByUserId, teamUpdatedByUser.id))
    .leftJoin(
      teamPublishedByUser,
      eq(teamMembers.publishedByUserId, teamPublishedByUser.id),
    )
    .where(eq(teamMembers.id, id))
    .limit(1);
}

function selectPublishedTeamRows(dbClient: TeamTimelineSelectClient, id: string) {
  return dbClient
    .select({
      id: publishedTeamMembers.id,
      name: publishedTeamMembers.name,
      roleTitle: publishedTeamMembers.roleTitle,
      imageRef: publishedTeamMembers.imageRef,
      expertise: publishedTeamMembers.expertise,
      shortDescription: publishedTeamMembers.shortDescription,
      visibility: publishedTeamMembers.visibility,
      displayOrder: publishedTeamMembers.displayOrder,
      publishedByUserId: publishedTeamMembers.publishedByUserId,
      createdAt: publishedTeamMembers.createdAt,
      updatedAt: publishedTeamMembers.updatedAt,
      publishedAt: publishedTeamMembers.publishedAt,
    })
    .from(publishedTeamMembers)
    .where(eq(publishedTeamMembers.id, id))
    .limit(1);
}

function selectDraftTimelineRows(dbClient: TeamTimelineSelectClient, id: string) {
  return dbClient
    .select({
      id: timelineMilestones.id,
      periodLabel: timelineMilestones.periodLabel,
      title: timelineMilestones.title,
      description: timelineMilestones.description,
      visibility: timelineMilestones.visibility,
      displayOrder: timelineMilestones.displayOrder,
      updatedByUserId: timelineMilestones.updatedByUserId,
      publishedByUserId: timelineMilestones.publishedByUserId,
      createdAt: timelineMilestones.createdAt,
      updatedAt: timelineMilestones.updatedAt,
      publishedAt: timelineMilestones.publishedAt,
      updatedByEmail: timelineUpdatedByUser.email,
      updatedByName: timelineUpdatedByUser.name,
      publishedByEmail: timelinePublishedByUser.email,
      publishedByName: timelinePublishedByUser.name,
    })
    .from(timelineMilestones)
    .leftJoin(
      timelineUpdatedByUser,
      eq(timelineMilestones.updatedByUserId, timelineUpdatedByUser.id),
    )
    .leftJoin(
      timelinePublishedByUser,
      eq(timelineMilestones.publishedByUserId, timelinePublishedByUser.id),
    )
    .where(eq(timelineMilestones.id, id))
    .limit(1);
}

function selectPublishedTimelineRows(
  dbClient: TeamTimelineSelectClient,
  id: string,
) {
  return dbClient
    .select({
      id: publishedTimelineMilestones.id,
      periodLabel: publishedTimelineMilestones.periodLabel,
      title: publishedTimelineMilestones.title,
      description: publishedTimelineMilestones.description,
      visibility: publishedTimelineMilestones.visibility,
      displayOrder: publishedTimelineMilestones.displayOrder,
      publishedByUserId: publishedTimelineMilestones.publishedByUserId,
      createdAt: publishedTimelineMilestones.createdAt,
      updatedAt: publishedTimelineMilestones.updatedAt,
      publishedAt: publishedTimelineMilestones.publishedAt,
    })
    .from(publishedTimelineMilestones)
    .where(eq(publishedTimelineMilestones.id, id))
    .limit(1);
}

function toTeamRevisionSnapshot(
  row: TeamMemberDraftJoinRow | PublishedTeamMemberJoinRow | undefined,
): TeamTimelineRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    roleTitle: row.roleTitle,
    imageRef: normalizeText(row.imageRef),
    expertise: normalizeExpertise(row.expertise),
    shortDescription: row.shortDescription,
    visibility: row.visibility,
    displayOrder: row.displayOrder,
    updatedAt: toSnapshotDate(row.updatedAt),
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function toTimelineRevisionSnapshot(
  row:
    | TimelineMilestoneDraftJoinRow
    | PublishedTimelineMilestoneJoinRow
    | undefined,
): TeamTimelineRevisionSnapshot {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    periodLabel: row.periodLabel,
    title: row.title,
    description: row.description,
    visibility: row.visibility,
    displayOrder: row.displayOrder,
    updatedAt: toSnapshotDate(row.updatedAt),
    publishedAt: toSnapshotDate(row.publishedAt),
  };
}

function toTeamValuesRevisionSnapshot(
  values: TeamMemberDraftValues,
  updatedAt: Date,
  publishedAt?: Date | null,
): TeamTimelineRevisionSnapshotPayload {
  const snapshot: TeamTimelineRevisionSnapshotPayload = {
    id: values.id!,
    name: values.name,
    roleTitle: values.roleTitle,
    imageRef: values.imageRef,
    expertise: normalizeExpertise(values.expertise),
    shortDescription: values.shortDescription,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedAt: updatedAt.toISOString(),
  };

  if (publishedAt) {
    snapshot.publishedAt = publishedAt.toISOString();
  }

  return snapshot;
}

function toTimelineValuesRevisionSnapshot(
  values: TimelineMilestoneDraftValues,
  updatedAt: Date,
  publishedAt?: Date | null,
): TeamTimelineRevisionSnapshotPayload {
  const snapshot: TeamTimelineRevisionSnapshotPayload = {
    id: values.id!,
    periodLabel: values.periodLabel,
    title: values.title,
    description: values.description,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    updatedAt: updatedAt.toISOString(),
  };

  if (publishedAt) {
    snapshot.publishedAt = publishedAt.toISOString();
  }

  return snapshot;
}

function toPublishedTeamRevisionSnapshot(
  values: ReturnType<typeof getPublishedTeamValues>,
): TeamTimelineRevisionSnapshotPayload {
  return {
    id: values.id,
    name: values.name,
    roleTitle: values.roleTitle,
    imageRef: values.imageRef ?? "",
    expertise: normalizeExpertise(values.expertise),
    shortDescription: values.shortDescription,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt.toISOString(),
  };
}

function toPublishedTimelineRevisionSnapshot(
  values: ReturnType<typeof getPublishedTimelineValues>,
): TeamTimelineRevisionSnapshotPayload {
  return {
    id: values.id,
    periodLabel: values.periodLabel,
    title: values.title,
    description: values.description,
    visibility: values.visibility,
    displayOrder: values.displayOrder,
    publishedByUserId: values.publishedByUserId,
    publishedAt: values.publishedAt.toISOString(),
  };
}

function toPublishedTeamVisibilityRevisionSnapshot(
  row: PublishedTeamMemberJoinRow,
  visibility: TeamTimelineVisibility,
  updatedAt: Date,
): TeamTimelineRevisionSnapshotPayload {
  return {
    id: row.id,
    name: row.name,
    roleTitle: row.roleTitle,
    imageRef: normalizeText(row.imageRef),
    expertise: normalizeExpertise(row.expertise),
    shortDescription: row.shortDescription,
    visibility,
    displayOrder: row.displayOrder,
    updatedAt: updatedAt.toISOString(),
    publishedAt: row.publishedAt.toISOString(),
  };
}

function toPublishedTimelineVisibilityRevisionSnapshot(
  row: PublishedTimelineMilestoneJoinRow,
  visibility: TeamTimelineVisibility,
  updatedAt: Date,
): TeamTimelineRevisionSnapshotPayload {
  return {
    id: row.id,
    periodLabel: row.periodLabel,
    title: row.title,
    description: row.description,
    visibility,
    displayOrder: row.displayOrder,
    updatedAt: updatedAt.toISOString(),
    publishedAt: row.publishedAt.toISOString(),
  };
}

async function recordTeamTimelineRevision(
  database: TeamTimelineInsertClient,
  input: RecordRevisionInput,
  recordRevisionFn?: (input: RecordRevisionInput) => Promise<unknown>,
) {
  if (recordRevisionFn) {
    await recordRevisionFn(input);
  } else {
    await recordRevision(input, { dbClient: database });
  }
}

const teamFieldLabels = {
  id: "Team member",
  name: "Ten",
  roleTitle: "Chuc danh",
  imageRef: "Image reference",
  expertise: "Chuyen mon",
  shortDescription: "Mo ta ngan",
  visibility: "Trang thai",
  displayOrder: "Thu tu",
} satisfies Record<keyof TeamMemberDraftValues, string>;

const timelineFieldLabels = {
  id: "Timeline milestone",
  periodLabel: "Nam/ngay",
  title: "Tieu de",
  description: "Mo ta",
  visibility: "Trang thai",
  displayOrder: "Thu tu",
} satisfies Record<keyof TimelineMilestoneDraftValues, string>;

function isTeamField(value: unknown): value is keyof TeamMemberDraftValues {
  return typeof value === "string" && value in teamFieldLabels;
}

function isTimelineField(
  value: unknown,
): value is keyof TimelineMilestoneDraftValues {
  return typeof value === "string" && value in timelineFieldLabels;
}

function addTeamBlocker(
  blockers: TeamTimelinePublishBlocker<keyof TeamMemberFieldErrors>[],
  fieldErrors: TeamMemberFieldErrors,
  field: keyof TeamMemberFieldErrors,
  label: string,
  message: string,
  draftId: string,
) {
  fieldErrors[field] = message;
  blockers.push({
    id: `team-${draftId}-${String(field)}`,
    field,
    label,
    message,
    level: "blocker",
    targetId: `#team-${draftId}-${String(field)}`,
  });
}

function addTeamBlockerOnce(
  blockers: TeamTimelinePublishBlocker<keyof TeamMemberFieldErrors>[],
  fieldErrors: TeamMemberFieldErrors,
  field: keyof TeamMemberFieldErrors,
  label: string,
  message: string,
  draftId: string,
) {
  if (fieldErrors[field]) {
    return;
  }

  addTeamBlocker(blockers, fieldErrors, field, label, message, draftId);
}

function addTimelineBlocker(
  blockers: TeamTimelinePublishBlocker<keyof TimelineMilestoneFieldErrors>[],
  fieldErrors: TimelineMilestoneFieldErrors,
  field: keyof TimelineMilestoneFieldErrors,
  label: string,
  message: string,
  draftId: string,
) {
  fieldErrors[field] = message;
  blockers.push({
    id: `timeline-${draftId}-${String(field)}`,
    field,
    label,
    message,
    level: "blocker",
    targetId: `#timeline-${draftId}-${String(field)}`,
  });
}

function addTimelineBlockerOnce(
  blockers: TeamTimelinePublishBlocker<keyof TimelineMilestoneFieldErrors>[],
  fieldErrors: TimelineMilestoneFieldErrors,
  field: keyof TimelineMilestoneFieldErrors,
  label: string,
  message: string,
  draftId: string,
) {
  if (fieldErrors[field]) {
    return;
  }

  addTimelineBlocker(blockers, fieldErrors, field, label, message, draftId);
}

function addTeamSchemaBlockers(
  draft: TeamMemberDraftValues,
  blockers: TeamTimelinePublishBlocker<keyof TeamMemberFieldErrors>[],
  fieldErrors: TeamMemberFieldErrors,
) {
  const parsed = saveTeamMemberDraftSchema.safeParse(draft);
  const id = draft.id ?? "unknown";

  if (parsed.success) {
    return;
  }

  for (const issue of parsed.error.issues) {
    const field = issue.path[0];

    if (!isTeamField(field)) {
      continue;
    }

    addTeamBlockerOnce(
      blockers,
      fieldErrors,
      field,
      teamFieldLabels[field],
      issue.message,
      id,
    );
  }
}

function addTimelineSchemaBlockers(
  draft: TimelineMilestoneDraftValues,
  blockers: TeamTimelinePublishBlocker<keyof TimelineMilestoneFieldErrors>[],
  fieldErrors: TimelineMilestoneFieldErrors,
) {
  const parsed = saveTimelineMilestoneDraftSchema.safeParse(draft);
  const id = draft.id ?? "unknown";

  if (parsed.success) {
    return;
  }

  for (const issue of parsed.error.issues) {
    const field = issue.path[0];

    if (!isTimelineField(field)) {
      continue;
    }

    addTimelineBlockerOnce(
      blockers,
      fieldErrors,
      field,
      timelineFieldLabels[field],
      issue.message,
      id,
    );
  }
}

function validateTeamMemberDraft(
  draft: TeamMemberDraftValues,
):
  | { success: true }
  | {
      success: false;
      blockers: TeamTimelinePublishBlocker<keyof TeamMemberFieldErrors>[];
      fieldErrors: TeamMemberFieldErrors;
    } {
  const blockers: TeamTimelinePublishBlocker<keyof TeamMemberFieldErrors>[] = [];
  const fieldErrors: TeamMemberFieldErrors = {};
  const id = draft.id ?? "unknown";

  addTeamSchemaBlockers(draft, blockers, fieldErrors);

  if (draft.visibility === "draft") {
    addTeamBlockerOnce(
      blockers,
      fieldErrors,
      "visibility",
      "Trang thai",
      "Chon Visible, Hidden hoac Archived truoc khi publish.",
      id,
    );
  }

  if (!draft.name.trim()) {
    addTeamBlockerOnce(
      blockers,
      fieldErrors,
      "name",
      "Ten",
      "Ten la bat buoc.",
      id,
    );
  }

  if (!draft.roleTitle.trim()) {
    addTeamBlockerOnce(
      blockers,
      fieldErrors,
      "roleTitle",
      "Chuc danh",
      "Chuc danh/vai tro la bat buoc.",
      id,
    );
  }

  if (draft.expertise.length === 0) {
    addTeamBlockerOnce(
      blockers,
      fieldErrors,
      "expertise",
      "Chuyen mon",
      "Nhap it nhat mot chuyen mon.",
      id,
    );
  }

  if (!draft.shortDescription.trim()) {
    addTeamBlockerOnce(
      blockers,
      fieldErrors,
      "shortDescription",
      "Mo ta ngan",
      "Mo ta ngan la bat buoc.",
      id,
    );
  }

  if (
    !Number.isInteger(draft.displayOrder) ||
    draft.displayOrder < 0 ||
    draft.displayOrder > 9999
  ) {
    addTeamBlockerOnce(
      blockers,
      fieldErrors,
      "displayOrder",
      "Thu tu",
      "Thu tu hien thi phai la so nguyen tu 0 den 9999.",
      id,
    );
  }

  if (blockers.length > 0) {
    return { success: false, blockers, fieldErrors };
  }

  return { success: true };
}

function validateTimelineMilestoneDraft(
  draft: TimelineMilestoneDraftValues,
):
  | { success: true }
  | {
      success: false;
      blockers: TeamTimelinePublishBlocker<keyof TimelineMilestoneFieldErrors>[];
      fieldErrors: TimelineMilestoneFieldErrors;
    } {
  const blockers: TeamTimelinePublishBlocker<keyof TimelineMilestoneFieldErrors>[] = [];
  const fieldErrors: TimelineMilestoneFieldErrors = {};
  const id = draft.id ?? "unknown";

  addTimelineSchemaBlockers(draft, blockers, fieldErrors);

  if (draft.visibility === "draft") {
    addTimelineBlockerOnce(
      blockers,
      fieldErrors,
      "visibility",
      "Trang thai",
      "Chon Visible, Hidden hoac Archived truoc khi publish.",
      id,
    );
  }

  if (!draft.periodLabel.trim()) {
    addTimelineBlockerOnce(
      blockers,
      fieldErrors,
      "periodLabel",
      "Nam/ngay",
      "Nam/ngay hien thi la bat buoc.",
      id,
    );
  }

  if (!draft.title.trim()) {
    addTimelineBlockerOnce(
      blockers,
      fieldErrors,
      "title",
      "Tieu de",
      "Tieu de cot moc la bat buoc.",
      id,
    );
  }

  if (!draft.description.trim()) {
    addTimelineBlockerOnce(
      blockers,
      fieldErrors,
      "description",
      "Mo ta",
      "Mo ta cot moc la bat buoc.",
      id,
    );
  }

  if (
    !Number.isInteger(draft.displayOrder) ||
    draft.displayOrder < 0 ||
    draft.displayOrder > 9999
  ) {
    addTimelineBlockerOnce(
      blockers,
      fieldErrors,
      "displayOrder",
      "Thu tu",
      "Thu tu hien thi phai la so nguyen tu 0 den 9999.",
      id,
    );
  }

  if (blockers.length > 0) {
    return { success: false, blockers, fieldErrors };
  }

  return { success: true };
}

function toPublicTeamMember(values: TeamMemberDraftValues): PublicTeamMember | null {
  if (values.visibility !== "visible") {
    return null;
  }

  return {
    name: values.name,
    roleTitle: values.roleTitle,
    imageRef: values.imageRef,
    expertise: normalizeExpertise(values.expertise),
    shortDescription: values.shortDescription,
  };
}

function toPublicTimelineMilestone(
  values: TimelineMilestoneDraftValues,
): PublicTimelineMilestone | null {
  if (values.visibility !== "visible") {
    return null;
  }

  return {
    periodLabel: values.periodLabel,
    title: values.title,
    description: values.description,
  };
}

function getMissingTeamDraft(input: PublishTeamMemberInput): TeamMemberDraftValues {
  return {
    id: input.id,
    name: "",
    roleTitle: "",
    imageRef: "",
    expertise: [],
    shortDescription: "",
    visibility: "draft",
    displayOrder: 0,
  };
}

function getMissingTimelineDraft(
  input: PublishTimelineMilestoneInput,
): TimelineMilestoneDraftValues {
  return {
    id: input.id,
    periodLabel: "",
    title: "",
    description: "",
    visibility: "draft",
    displayOrder: 0,
  };
}

function toTeamListLikeItem(
  values: TeamMemberDraftValues,
  updatedAt: Date,
): TeamMemberListItem {
  const status = getTeamTimelineVisibilityPresentation(values.visibility);

  return {
    ...values,
    id: values.id!,
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: "Co thay doi nhap",
    lifecycleVariant: "warning",
    expertiseSummary:
      values.expertise.length > 0 ? values.expertise.join(", ") : "Chua nhap chuyen mon",
    updatedAt,
    updatedAtLabel: new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(updatedAt),
    updatedByUserId: null,
    updatedByEmail: null,
    updatedByName: null,
    publishedAt: null,
    publishedAtLabel: "Chua publish",
    publishedByUserId: null,
    publishedByEmail: null,
    publishedByName: null,
  };
}

function toTimelineListLikeItem(
  values: TimelineMilestoneDraftValues,
  updatedAt: Date,
): TimelineMilestoneListItem {
  const status = getTeamTimelineVisibilityPresentation(values.visibility);

  return {
    ...values,
    id: values.id!,
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: "Co thay doi nhap",
    lifecycleVariant: "warning",
    updatedAt,
    updatedAtLabel: new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(updatedAt),
    updatedByUserId: null,
    updatedByEmail: null,
    updatedByName: null,
    publishedAt: null,
    publishedAtLabel: "Chua publish",
    publishedByUserId: null,
    publishedByEmail: null,
    publishedByName: null,
  };
}

export async function saveTeamMemberDraft(
  input: SaveTeamMemberDraftInput,
  options: TeamTimelineServiceOptions,
): Promise<SaveTeamMemberDraftResult> {
  const id = input.id ?? randomUUID();
  const values = toTeamDraftValues(input, id);

  const persistDraft = async (
    database: TeamTimelineWriteClient,
  ): Promise<SaveTeamMemberDraftResult> => {
    const updatedAt = options.now ?? new Date();
    const existingRows = input.id
      ? ((await selectDraftTeamRows(database, input.id)) as TeamMemberDraftJoinRow[])
      : [];

    if (input.id && existingRows.length === 0) {
      return {
        success: false,
        values,
        formError: "Khong tim thay team member.",
      };
    }

    const previousSnapshot = toTeamRevisionSnapshot(existingRows[0]);
    const insertValues = getTeamDraftInsertValues(
      values,
      options.actorUserId,
      updatedAt,
    );

    await database
      .insert(teamMembers)
      .values(insertValues)
      .onConflictDoUpdate({
        target: teamMembers.id,
        set: getTeamDraftConflictSet(insertValues),
      });

    await recordTeamTimelineRevision(
      database,
      {
        entityType: "team_member",
        entityId: id,
        entityLabel: getTeamEntityLabel(values),
        changeType: "draft_saved",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toTeamValuesRevisionSnapshot(
          values,
          updatedAt,
          existingRows[0]?.publishedAt,
        ),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values,
      item: toTeamListLikeItem(values, updatedAt),
      message: "Ban nhap team member da duoc luu.",
    };
  };

  try {
    if (options.dbClient) {
      return await persistDraft(options.dbClient);
    }

    return await withTeamTimelineWrite(persistDraft);
  } catch {
    return {
      success: false,
      values,
      formError: saveTeamFailureMessage,
      retryable: true,
    };
  }
}

export async function publishTeamMember(
  input: PublishTeamMemberInput,
  options: TeamTimelineServiceOptions,
): Promise<PublishTeamMemberResult> {
  let lastDraft: TeamMemberDraftValues | null = null;

  const publishDraft = async (
    database: TeamTimelineWriteClient,
  ): Promise<PublishTeamMemberResult> => {
    const rows = (await selectDraftTeamRows(database, input.id)) as TeamMemberDraftJoinRow[];
    const draft = teamRowToDraftValues(rows[0]);

    if (!draft) {
      return {
        success: false,
        draft: getMissingTeamDraft(input),
        formError: "Khong tim thay team member.",
      };
    }

    lastDraft = draft;
    const validation = validateTeamMemberDraft(draft);

    if (!validation.success) {
      return {
        success: false,
        draft,
        blockers: validation.blockers,
        fieldErrors: validation.fieldErrors,
        formError: publishBlockedMessage,
      };
    }

    const publishedAt = options.now ?? new Date();
    const values = getPublishedTeamValues(
      draft,
      options.actorUserId,
      publishedAt,
    );
    const previousPublishedRows = (await selectPublishedTeamRows(
      database,
      draft.id!,
    )) as PublishedTeamMemberJoinRow[];

    await database
      .insert(publishedTeamMembers)
      .values(values)
      .onConflictDoUpdate({
        target: publishedTeamMembers.id,
        set: getPublishedTeamConflictSet(values),
      });

    await database
      .update(teamMembers)
      .set({
        publishedByUserId: options.actorUserId,
        publishedAt,
        updatedByUserId: options.actorUserId,
        updatedAt: publishedAt,
      })
      .where(eq(teamMembers.id, draft.id!))
      .returning({ id: teamMembers.id });

    await recordTeamTimelineRevision(
      database,
      {
        entityType: "team_member",
        entityId: draft.id!,
        entityLabel: getTeamEntityLabel(draft),
        changeType: "published",
        actorUserId: options.actorUserId,
        previousSnapshot: toTeamRevisionSnapshot(previousPublishedRows[0]),
        newSnapshot: toPublishedTeamRevisionSnapshot(values),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      draft,
      publishedItems: [toPublicTeamMember(draft)].filter(
        (item): item is PublicTeamMember => Boolean(item),
      ),
      message: "Team member cong khai da duoc cap nhat.",
    };
  };

  try {
    if (options.dbClient) {
      return await publishDraft(options.dbClient);
    }

    return await withTeamTimelineWrite(publishDraft);
  } catch {
    return {
      success: false,
      draft: lastDraft ?? getMissingTeamDraft(input),
      formError: publishTeamFailureMessage,
      retryable: true,
    };
  }
}

interface TeamMemberVisibilityChange {
  visibility: Exclude<TeamTimelineVisibility, "draft">;
  changeType: Extract<RecordRevisionInput["changeType"], "hidden" | "unhidden" | "archived">;
  successMessage: string;
  failureMessage: string;
}

async function updateTeamMemberVisibility(
  input: HideTeamMemberInput,
  options: TeamTimelineServiceOptions,
  change: TeamMemberVisibilityChange,
): Promise<TeamMemberVisibilityResult> {
  const updateDraft = async (
    database: TeamTimelineWriteClient,
  ): Promise<TeamMemberVisibilityResult> => {
    const rows = (await selectDraftTeamRows(database, input.id)) as TeamMemberDraftJoinRow[];
    const draft = teamRowToDraftValues(rows[0]);

    if (!draft) {
      return {
        success: false,
        formError: "Khong tim thay team member.",
      };
    }

    const updatedAt = options.now ?? new Date();
    const previousPublishedRows = (await selectPublishedTeamRows(
      database,
      input.id,
    )) as PublishedTeamMemberJoinRow[];
    const previousPublished = previousPublishedRows[0];
    const previousSnapshot =
      toTeamRevisionSnapshot(previousPublished) ?? toTeamRevisionSnapshot(rows[0]);
    const values: TeamMemberDraftValues = {
      ...draft,
      visibility: change.visibility,
    };

    const updatedRows = (await database
      .update(teamMembers)
      .set({
        visibility: change.visibility,
        updatedByUserId: options.actorUserId,
        updatedAt,
      })
      .where(eq(teamMembers.id, input.id))
      .returning({ id: teamMembers.id })) as { id: string }[];

    if (updatedRows.length === 0) {
      return {
        success: false,
        values,
        formError: "Khong tim thay team member.",
      };
    }

    if (previousPublished) {
      await database
        .update(publishedTeamMembers)
        .set({
          visibility: change.visibility,
          updatedAt,
        })
        .where(eq(publishedTeamMembers.id, input.id))
        .returning({ id: publishedTeamMembers.id });
    }

    await recordTeamTimelineRevision(
      database,
      {
        entityType: "team_member",
        entityId: input.id,
        entityLabel: getTeamEntityLabel(values),
        changeType: change.changeType,
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: previousPublished
          ? toPublishedTeamVisibilityRevisionSnapshot(
              previousPublished,
              change.visibility,
              updatedAt,
            )
          : toTeamValuesRevisionSnapshot(values, updatedAt, rows[0]?.publishedAt),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values,
      message: change.successMessage,
    };
  };

  try {
    if (options.dbClient) {
      return await updateDraft(options.dbClient);
    }

    return await withTeamTimelineWrite(updateDraft);
  } catch {
    return {
      success: false,
      formError: change.failureMessage,
      retryable: true,
    };
  }
}

export async function hideTeamMember(
  input: HideTeamMemberInput,
  options: TeamTimelineServiceOptions,
): Promise<HideTeamMemberResult> {
  return updateTeamMemberVisibility(input, options, {
    visibility: "hidden",
    changeType: "hidden",
    successMessage: "Team member da duoc an khoi public About page.",
    failureMessage: hideTeamFailureMessage,
  });
}

export async function archiveTeamMember(
  input: ArchiveTeamMemberInput,
  options: TeamTimelineServiceOptions,
): Promise<ArchiveTeamMemberResult> {
  return updateTeamMemberVisibility(input, options, {
    visibility: "archived",
    changeType: "archived",
    successMessage: "Team member da duoc chuyen sang luu tru.",
    failureMessage: archiveTeamFailureMessage,
  });
}

export async function unhideTeamMember(
  input: UnhideTeamMemberInput,
  options: TeamTimelineServiceOptions,
): Promise<UnhideTeamMemberResult> {
  return updateTeamMemberVisibility(input, options, {
    visibility: "visible",
    changeType: "unhidden",
    successMessage: "Team member da duoc hien lai tren public About snapshot.",
    failureMessage: unhideTeamFailureMessage,
  });
}

export async function saveTimelineMilestoneDraft(
  input: SaveTimelineMilestoneDraftInput,
  options: TeamTimelineServiceOptions,
): Promise<SaveTimelineMilestoneDraftResult> {
  const id = input.id ?? randomUUID();
  const values = toTimelineDraftValues(input, id);

  const persistDraft = async (
    database: TeamTimelineWriteClient,
  ): Promise<SaveTimelineMilestoneDraftResult> => {
    const updatedAt = options.now ?? new Date();
    const existingRows = input.id
      ? ((await selectDraftTimelineRows(
          database,
          input.id,
        )) as TimelineMilestoneDraftJoinRow[])
      : [];

    if (input.id && existingRows.length === 0) {
      return {
        success: false,
        values,
        formError: "Khong tim thay timeline milestone.",
      };
    }

    const previousSnapshot = toTimelineRevisionSnapshot(existingRows[0]);
    const insertValues = getTimelineDraftInsertValues(
      values,
      options.actorUserId,
      updatedAt,
    );

    await database
      .insert(timelineMilestones)
      .values(insertValues)
      .onConflictDoUpdate({
        target: timelineMilestones.id,
        set: getTimelineDraftConflictSet(insertValues),
      });

    await recordTeamTimelineRevision(
      database,
      {
        entityType: "timeline_milestone",
        entityId: id,
        entityLabel: getTimelineEntityLabel(values),
        changeType: "draft_saved",
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: toTimelineValuesRevisionSnapshot(
          values,
          updatedAt,
          existingRows[0]?.publishedAt,
        ),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values,
      item: toTimelineListLikeItem(values, updatedAt),
      message: "Ban nhap timeline milestone da duoc luu.",
    };
  };

  try {
    if (options.dbClient) {
      return await persistDraft(options.dbClient);
    }

    return await withTeamTimelineWrite(persistDraft);
  } catch {
    return {
      success: false,
      values,
      formError: saveTimelineFailureMessage,
      retryable: true,
    };
  }
}

export async function publishTimelineMilestone(
  input: PublishTimelineMilestoneInput,
  options: TeamTimelineServiceOptions,
): Promise<PublishTimelineMilestoneResult> {
  let lastDraft: TimelineMilestoneDraftValues | null = null;

  const publishDraft = async (
    database: TeamTimelineWriteClient,
  ): Promise<PublishTimelineMilestoneResult> => {
    const rows = (await selectDraftTimelineRows(
      database,
      input.id,
    )) as TimelineMilestoneDraftJoinRow[];
    const draft = timelineRowToDraftValues(rows[0]);

    if (!draft) {
      return {
        success: false,
        draft: getMissingTimelineDraft(input),
        formError: "Khong tim thay timeline milestone.",
      };
    }

    lastDraft = draft;
    const validation = validateTimelineMilestoneDraft(draft);

    if (!validation.success) {
      return {
        success: false,
        draft,
        blockers: validation.blockers,
        fieldErrors: validation.fieldErrors,
        formError: publishBlockedMessage,
      };
    }

    const publishedAt = options.now ?? new Date();
    const values = getPublishedTimelineValues(
      draft,
      options.actorUserId,
      publishedAt,
    );
    const previousPublishedRows = (await selectPublishedTimelineRows(
      database,
      draft.id!,
    )) as PublishedTimelineMilestoneJoinRow[];

    await database
      .insert(publishedTimelineMilestones)
      .values(values)
      .onConflictDoUpdate({
        target: publishedTimelineMilestones.id,
        set: getPublishedTimelineConflictSet(values),
      });

    await database
      .update(timelineMilestones)
      .set({
        publishedByUserId: options.actorUserId,
        publishedAt,
        updatedByUserId: options.actorUserId,
        updatedAt: publishedAt,
      })
      .where(eq(timelineMilestones.id, draft.id!))
      .returning({ id: timelineMilestones.id });

    await recordTeamTimelineRevision(
      database,
      {
        entityType: "timeline_milestone",
        entityId: draft.id!,
        entityLabel: getTimelineEntityLabel(draft),
        changeType: "published",
        actorUserId: options.actorUserId,
        previousSnapshot: toTimelineRevisionSnapshot(previousPublishedRows[0]),
        newSnapshot: toPublishedTimelineRevisionSnapshot(values),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      draft,
      publishedItems: [toPublicTimelineMilestone(draft)].filter(
        (item): item is PublicTimelineMilestone => Boolean(item),
      ),
      message: "Timeline milestone cong khai da duoc cap nhat.",
    };
  };

  try {
    if (options.dbClient) {
      return await publishDraft(options.dbClient);
    }

    return await withTeamTimelineWrite(publishDraft);
  } catch {
    return {
      success: false,
      draft: lastDraft ?? getMissingTimelineDraft(input),
      formError: publishTimelineFailureMessage,
      retryable: true,
    };
  }
}

interface TimelineMilestoneVisibilityChange {
  visibility: Exclude<TeamTimelineVisibility, "draft">;
  changeType: Extract<RecordRevisionInput["changeType"], "hidden" | "unhidden" | "archived">;
  successMessage: string;
  failureMessage: string;
}

async function updateTimelineMilestoneVisibility(
  input: HideTimelineMilestoneInput,
  options: TeamTimelineServiceOptions,
  change: TimelineMilestoneVisibilityChange,
): Promise<TimelineMilestoneVisibilityResult> {
  const updateDraft = async (
    database: TeamTimelineWriteClient,
  ): Promise<TimelineMilestoneVisibilityResult> => {
    const rows = (await selectDraftTimelineRows(
      database,
      input.id,
    )) as TimelineMilestoneDraftJoinRow[];
    const draft = timelineRowToDraftValues(rows[0]);

    if (!draft) {
      return {
        success: false,
        formError: "Khong tim thay timeline milestone.",
      };
    }

    const updatedAt = options.now ?? new Date();
    const previousPublishedRows = (await selectPublishedTimelineRows(
      database,
      input.id,
    )) as PublishedTimelineMilestoneJoinRow[];
    const previousPublished = previousPublishedRows[0];
    const previousSnapshot =
      toTimelineRevisionSnapshot(previousPublished) ??
      toTimelineRevisionSnapshot(rows[0]);
    const values: TimelineMilestoneDraftValues = {
      ...draft,
      visibility: change.visibility,
    };

    const updatedRows = (await database
      .update(timelineMilestones)
      .set({
        visibility: change.visibility,
        updatedByUserId: options.actorUserId,
        updatedAt,
      })
      .where(eq(timelineMilestones.id, input.id))
      .returning({ id: timelineMilestones.id })) as { id: string }[];

    if (updatedRows.length === 0) {
      return {
        success: false,
        values,
        formError: "Khong tim thay timeline milestone.",
      };
    }

    if (previousPublished) {
      await database
        .update(publishedTimelineMilestones)
        .set({
          visibility: change.visibility,
          updatedAt,
        })
        .where(eq(publishedTimelineMilestones.id, input.id))
        .returning({ id: publishedTimelineMilestones.id });
    }

    await recordTeamTimelineRevision(
      database,
      {
        entityType: "timeline_milestone",
        entityId: input.id,
        entityLabel: getTimelineEntityLabel(values),
        changeType: change.changeType,
        actorUserId: options.actorUserId,
        previousSnapshot,
        newSnapshot: previousPublished
          ? toPublishedTimelineVisibilityRevisionSnapshot(
              previousPublished,
              change.visibility,
              updatedAt,
            )
          : toTimelineValuesRevisionSnapshot(values, updatedAt, rows[0]?.publishedAt),
      },
      options.recordRevisionFn,
    );

    return {
      success: true,
      values,
      message: change.successMessage,
    };
  };

  try {
    if (options.dbClient) {
      return await updateDraft(options.dbClient);
    }

    return await withTeamTimelineWrite(updateDraft);
  } catch {
    return {
      success: false,
      formError: change.failureMessage,
      retryable: true,
    };
  }
}

export async function hideTimelineMilestone(
  input: HideTimelineMilestoneInput,
  options: TeamTimelineServiceOptions,
): Promise<HideTimelineMilestoneResult> {
  return updateTimelineMilestoneVisibility(input, options, {
    visibility: "hidden",
    changeType: "hidden",
    successMessage: "Timeline milestone da duoc an khoi public About page.",
    failureMessage: hideTimelineFailureMessage,
  });
}

export async function archiveTimelineMilestone(
  input: ArchiveTimelineMilestoneInput,
  options: TeamTimelineServiceOptions,
): Promise<ArchiveTimelineMilestoneResult> {
  return updateTimelineMilestoneVisibility(input, options, {
    visibility: "archived",
    changeType: "archived",
    successMessage: "Timeline milestone da duoc chuyen sang luu tru.",
    failureMessage: archiveTimelineFailureMessage,
  });
}

export async function unhideTimelineMilestone(
  input: UnhideTimelineMilestoneInput,
  options: TeamTimelineServiceOptions,
): Promise<UnhideTimelineMilestoneResult> {
  return updateTimelineMilestoneVisibility(input, options, {
    visibility: "visible",
    changeType: "unhidden",
    successMessage: "Timeline milestone da duoc hien lai tren public About snapshot.",
    failureMessage: unhideTimelineFailureMessage,
  });
}
