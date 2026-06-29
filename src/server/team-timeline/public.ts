import { asc } from "drizzle-orm";

import { db } from "@db/client";
import {
  publishedTeamMembers,
  publishedTimelineMilestones,
} from "@db/schema/team-timeline";
import type {
  PublishedTeamMemberJoinRow,
  PublishedTeamMembersModel,
  PublishedTimelineMilestoneJoinRow,
  PublishedTimelineMilestonesModel,
  PublicTeamMember,
  PublicTimelineMilestone,
} from "./team-timeline.types";

type TeamTimelineSelectClient = Pick<typeof db, "select">;

interface PublishedTeamTimelineOptions {
  dbClient?: TeamTimelineSelectClient;
}

function normalizeText(value: string | null | undefined) {
  return value?.trim() ?? "";
}

function normalizeExpertise(value: unknown) {
  return Array.isArray(value)
    ? value.map((item) => String(item).trim()).filter(Boolean)
    : [];
}

function toPublicTeamMember(row: PublishedTeamMemberJoinRow): PublicTeamMember {
  return {
    name: normalizeText(row.name),
    roleTitle: normalizeText(row.roleTitle),
    imageRef: normalizeText(row.imageRef),
    expertise: normalizeExpertise(row.expertise),
    shortDescription: normalizeText(row.shortDescription),
  };
}

function toPublicTimelineMilestone(
  row: PublishedTimelineMilestoneJoinRow,
): PublicTimelineMilestone {
  return {
    periodLabel: normalizeText(row.periodLabel),
    title: normalizeText(row.title),
    description: normalizeText(row.description),
  };
}

function isVisiblePublicTeamMember(row: PublishedTeamMemberJoinRow) {
  return (
    row.visibility === "visible" &&
    Boolean(normalizeText(row.name)) &&
    Boolean(normalizeText(row.roleTitle)) &&
    normalizeExpertise(row.expertise).length > 0 &&
    Boolean(normalizeText(row.shortDescription))
  );
}

function isVisiblePublicTimelineMilestone(
  row: PublishedTimelineMilestoneJoinRow,
) {
  return (
    row.visibility === "visible" &&
    Boolean(normalizeText(row.periodLabel)) &&
    Boolean(normalizeText(row.title)) &&
    Boolean(normalizeText(row.description))
  );
}

function comparePublishedTeamMembers(
  left: PublishedTeamMemberJoinRow,
  right: PublishedTeamMemberJoinRow,
) {
  return (
    left.displayOrder - right.displayOrder ||
    normalizeText(left.name).localeCompare(normalizeText(right.name), "vi") ||
    left.id.localeCompare(right.id)
  );
}

function comparePublishedTimelineMilestones(
  left: PublishedTimelineMilestoneJoinRow,
  right: PublishedTimelineMilestoneJoinRow,
) {
  return (
    left.displayOrder - right.displayOrder ||
    normalizeText(left.periodLabel).localeCompare(
      normalizeText(right.periodLabel),
      "vi",
    ) ||
    normalizeText(left.title).localeCompare(normalizeText(right.title), "vi") ||
    left.id.localeCompare(right.id)
  );
}

function selectPublishedTeamMemberRows(dbClient: TeamTimelineSelectClient) {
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
    .from(publishedTeamMembers);
}

function selectPublishedTimelineMilestoneRows(
  dbClient: TeamTimelineSelectClient,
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
    .from(publishedTimelineMilestones);
}

export async function getPublishedTeamMembers(
  options: PublishedTeamTimelineOptions = {},
): Promise<PublishedTeamMembersModel> {
  const dbClient = options.dbClient ?? db;
  let rows: PublishedTeamMemberJoinRow[];

  try {
    rows = (await selectPublishedTeamMemberRows(dbClient).orderBy(
      asc(publishedTeamMembers.displayOrder),
      asc(publishedTeamMembers.name),
      asc(publishedTeamMembers.id),
    )) as PublishedTeamMemberJoinRow[];
  } catch (error) {
    if (!options.dbClient) {
      return { source: "fallback", items: [] };
    }

    throw error;
  }

  if (rows.length === 0) {
    return { source: "fallback", items: [] };
  }

  return {
    source: "published",
    items: rows
      .filter(isVisiblePublicTeamMember)
      .sort(comparePublishedTeamMembers)
      .map(toPublicTeamMember),
  };
}

export async function getPublishedTimelineMilestones(
  options: PublishedTeamTimelineOptions = {},
): Promise<PublishedTimelineMilestonesModel> {
  const dbClient = options.dbClient ?? db;
  let rows: PublishedTimelineMilestoneJoinRow[];

  try {
    rows = (await selectPublishedTimelineMilestoneRows(dbClient).orderBy(
      asc(publishedTimelineMilestones.displayOrder),
      asc(publishedTimelineMilestones.periodLabel),
      asc(publishedTimelineMilestones.title),
      asc(publishedTimelineMilestones.id),
    )) as PublishedTimelineMilestoneJoinRow[];
  } catch (error) {
    if (!options.dbClient) {
      return { source: "fallback", items: [] };
    }

    throw error;
  }

  if (rows.length === 0) {
    return { source: "fallback", items: [] };
  }

  return {
    source: "published",
    items: rows
      .filter(isVisiblePublicTimelineMilestone)
      .sort(comparePublishedTimelineMilestones)
      .map(toPublicTimelineMilestone),
  };
}
