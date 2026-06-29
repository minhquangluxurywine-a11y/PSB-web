import { and, desc, eq, inArray } from "drizzle-orm";

import { db } from "@db/client";
import { user } from "@db/schema/auth";
import { revisions } from "@db/schema/revisions";
import type { AdminRole } from "@server/auth/roles";
import {
  CONTENT_REVISION_ENTITY_TYPES,
  REVISION_CHANGE_TYPES,
  REVISION_ENTITY_TYPES,
  type RevisionChangeType,
  type RevisionDetail,
  type RevisionEntityType,
  type RevisionListItem,
} from "./revisions.types";

export const DEFAULT_REVISION_PAGE_SIZE = 25;

type RevisionSelectClient = Pick<typeof db, "select">;

interface RevisionListOptions {
  role: AdminRole;
  entityType?: RevisionEntityType | "all" | null;
  pageSize?: number;
  dbClient?: RevisionSelectClient;
}

interface RevisionDetailOptions {
  role: AdminRole;
  id: string;
  dbClient?: RevisionSelectClient;
}

type RevisionRow = {
  id: string;
  entityType: string;
  entityId: string;
  entityLabel: string;
  changeType: string;
  createdAt: Date;
  createdByUserId: string | null;
  createdByEmail: string | null;
  createdByName: string | null;
};

type RevisionDetailRow = RevisionRow & {
  previousSnapshot: RevisionDetail["previousSnapshot"];
  newSnapshot: RevisionDetail["newSnapshot"];
};

const createdAtFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function isRevisionEntityType(value: string): value is RevisionEntityType {
  return (REVISION_ENTITY_TYPES as readonly string[]).includes(value);
}

export function isRevisionChangeType(value: string): value is RevisionChangeType {
  return (REVISION_CHANGE_TYPES as readonly string[]).includes(value);
}

export function getAllowedRevisionEntityTypes(role: AdminRole): RevisionEntityType[] {
  if (role === "admin") {
    return [...REVISION_ENTITY_TYPES];
  }

  if (role === "editor") {
    return [...CONTENT_REVISION_ENTITY_TYPES];
  }

  return [];
}

function getPageSize(pageSize = DEFAULT_REVISION_PAGE_SIZE) {
  return Math.min(Math.max(pageSize, 1), 100);
}

function getCreatedAtLabel(createdAt: Date) {
  return createdAtFormatter.format(createdAt);
}

function toRevisionListItem(row: RevisionRow): RevisionListItem | null {
  if (!isRevisionEntityType(row.entityType) || !isRevisionChangeType(row.changeType)) {
    return null;
  }

  return {
    id: row.id,
    entityType: row.entityType,
    entityId: row.entityId,
    entityLabel: row.entityLabel,
    changeType: row.changeType,
    createdAt: row.createdAt,
    createdAtLabel: getCreatedAtLabel(row.createdAt),
    createdByUserId: row.createdByUserId,
    createdByEmail: row.createdByEmail,
    createdByName: row.createdByName,
  };
}

function toRevisionDetail(row: RevisionDetailRow): RevisionDetail | null {
  const item = toRevisionListItem(row);

  if (!item) {
    return null;
  }

  return {
    ...item,
    previousSnapshot: row.previousSnapshot,
    newSnapshot: row.newSnapshot,
  };
}

export async function getRevisionList({
  role,
  entityType,
  pageSize = DEFAULT_REVISION_PAGE_SIZE,
  dbClient = db,
}: RevisionListOptions): Promise<RevisionListItem[]> {
  const allowedTypes = getAllowedRevisionEntityTypes(role);

  if (allowedTypes.length === 0) {
    return [];
  }

  if (entityType && entityType !== "all" && !allowedTypes.includes(entityType)) {
    return [];
  }

  const conditions = [inArray(revisions.entityType, allowedTypes)];

  if (entityType && entityType !== "all") {
    conditions.push(eq(revisions.entityType, entityType));
  }

  const rows = (await dbClient
    .select({
      id: revisions.id,
      entityType: revisions.entityType,
      entityId: revisions.entityId,
      entityLabel: revisions.entityLabel,
      changeType: revisions.changeType,
      createdAt: revisions.createdAt,
      createdByUserId: revisions.createdByUserId,
      createdByEmail: user.email,
      createdByName: user.name,
    })
    .from(revisions)
    .leftJoin(user, eq(revisions.createdByUserId, user.id))
    .where(and(...conditions))
    .orderBy(desc(revisions.createdAt))
    .limit(getPageSize(pageSize))) as RevisionRow[];

  return rows.flatMap((row) => {
    const item = toRevisionListItem(row);

    return item ? [item] : [];
  });
}

export async function getRevisionDetail({
  role,
  id,
  dbClient = db,
}: RevisionDetailOptions): Promise<RevisionDetail | null> {
  const allowedTypes = getAllowedRevisionEntityTypes(role);

  if (allowedTypes.length === 0) {
    return null;
  }

  const [row] = (await dbClient
    .select({
      id: revisions.id,
      entityType: revisions.entityType,
      entityId: revisions.entityId,
      entityLabel: revisions.entityLabel,
      changeType: revisions.changeType,
      previousSnapshot: revisions.previousSnapshot,
      newSnapshot: revisions.newSnapshot,
      createdAt: revisions.createdAt,
      createdByUserId: revisions.createdByUserId,
      createdByEmail: user.email,
      createdByName: user.name,
    })
    .from(revisions)
    .leftJoin(user, eq(revisions.createdByUserId, user.id))
    .where(and(eq(revisions.id, id), inArray(revisions.entityType, allowedTypes)))
    .limit(1)) as RevisionDetailRow[];

  return row ? toRevisionDetail(row) : null;
}
