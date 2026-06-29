import { asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "@db/client";
import { user } from "@db/schema/auth";
import {
  teamMembers,
  timelineMilestones,
} from "@db/schema/team-timeline";
import type {
  TeamMemberDraftJoinRow,
  TeamMemberDraftValues,
  TeamMemberListItem,
  TeamTimelineAdminModel,
  TeamTimelineStatusVariant,
  TeamTimelineVisibility,
  TimelineMilestoneDraftJoinRow,
  TimelineMilestoneDraftValues,
  TimelineMilestoneListItem,
} from "./team-timeline.types";
import { isTeamTimelineVisibility } from "./schemas";

type TeamTimelineSelectClient = Pick<typeof db, "select">;

const teamUpdatedByUser = alias(user, "team_updated_by_user");
const teamPublishedByUser = alias(user, "team_published_by_user");
const timelineUpdatedByUser = alias(user, "timeline_updated_by_user");
const timelinePublishedByUser = alias(user, "timeline_published_by_user");

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function getDateLabel(date: Date | null, fallback: string) {
  return date ? dateTimeFormatter.format(date) : fallback;
}

function normalizeVisibility(value: string): TeamTimelineVisibility {
  return isTeamTimelineVisibility(value) ? value : "draft";
}

function normalizeText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeExpertise(value: unknown) {
  return Array.isArray(value)
    ? value.map((item) => String(item).trim()).filter(Boolean)
    : [];
}

export function getDefaultTeamMemberValues(): TeamMemberDraftValues {
  return {
    name: "",
    roleTitle: "",
    imageRef: "",
    expertise: [],
    shortDescription: "",
    visibility: "draft",
    displayOrder: 0,
  };
}

export function getDefaultTimelineMilestoneValues(): TimelineMilestoneDraftValues {
  return {
    periodLabel: "",
    title: "",
    description: "",
    visibility: "draft",
    displayOrder: 0,
  };
}

export function getTeamTimelineVisibilityPresentation(
  visibility: string,
): { label: string; variant: TeamTimelineStatusVariant } {
  switch (visibility) {
    case "visible":
      return { label: "Hien thi", variant: "success" };
    case "hidden":
      return { label: "An", variant: "warning" };
    case "archived":
      return { label: "Luu tru", variant: "neutral" };
    case "draft":
    default:
      return { label: "Nhap", variant: "info" };
  }
}

function getLifecyclePresentation(
  row: { visibility: string; updatedAt: Date; publishedAt: Date | null },
): { label: string; variant: TeamTimelineStatusVariant } {
  if (!row.publishedAt) {
    return { label: "Chua publish", variant: "warning" };
  }

  if (row.updatedAt > row.publishedAt) {
    return { label: "Co thay doi nhap", variant: "warning" };
  }

  if (row.visibility === "hidden") {
    return { label: "An cong khai", variant: "warning" };
  }

  if (row.visibility === "archived") {
    return { label: "Da luu tru", variant: "neutral" };
  }

  return { label: "Cong khai", variant: "success" };
}

function getExpertiseSummary(expertise: readonly string[]) {
  return expertise.length > 0 ? expertise.join(", ") : "Chua nhap chuyen mon";
}

function selectTeamMemberRows(dbClient: TeamTimelineSelectClient) {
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
    );
}

function selectTimelineMilestoneRows(dbClient: TeamTimelineSelectClient) {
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
    );
}

function toTeamMemberListItem(
  row: TeamMemberDraftJoinRow,
): TeamMemberListItem {
  const visibility = normalizeVisibility(row.visibility);
  const status = getTeamTimelineVisibilityPresentation(visibility);
  const lifecycle = getLifecyclePresentation({ ...row, visibility });
  const expertise = normalizeExpertise(row.expertise);

  return {
    id: row.id,
    name: normalizeText(row.name),
    roleTitle: normalizeText(row.roleTitle),
    imageRef: normalizeText(row.imageRef),
    expertise,
    shortDescription: normalizeText(row.shortDescription),
    visibility,
    displayOrder: row.displayOrder,
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: lifecycle.label,
    lifecycleVariant: lifecycle.variant,
    expertiseSummary: getExpertiseSummary(expertise),
    updatedAt: row.updatedAt,
    updatedAtLabel: getDateLabel(row.updatedAt, "Chua cap nhat"),
    updatedByUserId: row.updatedByUserId,
    updatedByEmail: row.updatedByEmail,
    updatedByName: row.updatedByName,
    publishedAt: row.publishedAt,
    publishedAtLabel: getDateLabel(row.publishedAt, "Chua publish"),
    publishedByUserId: row.publishedByUserId,
    publishedByEmail: row.publishedByEmail,
    publishedByName: row.publishedByName,
  };
}

function toTimelineMilestoneListItem(
  row: TimelineMilestoneDraftJoinRow,
): TimelineMilestoneListItem {
  const visibility = normalizeVisibility(row.visibility);
  const status = getTeamTimelineVisibilityPresentation(visibility);
  const lifecycle = getLifecyclePresentation({ ...row, visibility });

  return {
    id: row.id,
    periodLabel: normalizeText(row.periodLabel),
    title: normalizeText(row.title),
    description: normalizeText(row.description),
    visibility,
    displayOrder: row.displayOrder,
    statusLabel: status.label,
    statusVariant: status.variant,
    lifecycleLabel: lifecycle.label,
    lifecycleVariant: lifecycle.variant,
    updatedAt: row.updatedAt,
    updatedAtLabel: getDateLabel(row.updatedAt, "Chua cap nhat"),
    updatedByUserId: row.updatedByUserId,
    updatedByEmail: row.updatedByEmail,
    updatedByName: row.updatedByName,
    publishedAt: row.publishedAt,
    publishedAtLabel: getDateLabel(row.publishedAt, "Chua publish"),
    publishedByUserId: row.publishedByUserId,
    publishedByEmail: row.publishedByEmail,
    publishedByName: row.publishedByName,
  };
}

export async function getTeamMembersAdminList({
  dbClient = db,
}: { dbClient?: TeamTimelineSelectClient } = {}): Promise<TeamMemberListItem[]> {
  const rows = (await selectTeamMemberRows(dbClient).orderBy(
    asc(teamMembers.displayOrder),
    desc(teamMembers.updatedAt),
    asc(teamMembers.name),
    asc(teamMembers.id),
  )) as TeamMemberDraftJoinRow[];

  return rows.map(toTeamMemberListItem);
}

export async function getTimelineMilestonesAdminList({
  dbClient = db,
}: {
  dbClient?: TeamTimelineSelectClient;
} = {}): Promise<TimelineMilestoneListItem[]> {
  const rows = (await selectTimelineMilestoneRows(dbClient).orderBy(
    asc(timelineMilestones.displayOrder),
    desc(timelineMilestones.updatedAt),
    asc(timelineMilestones.periodLabel),
    asc(timelineMilestones.title),
    asc(timelineMilestones.id),
  )) as TimelineMilestoneDraftJoinRow[];

  return rows.map(toTimelineMilestoneListItem);
}

export async function getTeamTimelineAdminModel({
  dbClient = db,
}: { dbClient?: TeamTimelineSelectClient } = {}): Promise<TeamTimelineAdminModel> {
  const [teamMemberItems, milestoneItems] = await Promise.all([
    getTeamMembersAdminList({ dbClient }),
    getTimelineMilestonesAdminList({ dbClient }),
  ]);

  return {
    teamMembers: teamMemberItems,
    timelineMilestones: milestoneItems,
  };
}
