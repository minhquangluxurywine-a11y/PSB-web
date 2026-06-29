import { and, asc, desc, eq, gt } from "drizzle-orm";

import { db } from "@db/client";
import { session as authSession, user } from "@db/schema/auth";
import { userAuditEvents } from "@db/schema/user-audit";
import {
  DEFAULT_INTERNAL_ROLE,
  parseAdminRole,
  type AdminRole,
} from "@server/auth/roles";
import {
  USER_AUDIT_CHANGE_TYPE_LABELS,
  sanitizeUserAuditSnapshot,
  type UserAuditChangeType,
} from "./audit";
import {
  getUserRoleLabel,
  USER_ROLE_SCOPE,
  USER_STATUS_LABELS,
  type UserAccountDetail,
  type UserAccountListItem,
  type UserAccountStatus,
  type UserAuditListItem,
  type UserAuditListResult,
  type UserSessionSummary,
} from "./users.types";

export interface UserAccountRow {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean | null;
  banReason: string | null;
  banExpires: Date | null;
  updatedAt: Date;
}

const updatedAtFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});
const USER_AUDIT_PAGE_SIZE = 25;
const MAX_USER_AUDIT_PAGE = 400;

export function isUserAccountActive(
  row: Pick<UserAccountRow, "banned" | "banExpires">,
  now = new Date(),
) {
  return !row.banned || Boolean(row.banExpires && row.banExpires < now);
}

export function isActiveAdminAccount(
  row: Pick<UserAccountRow, "role" | "banned" | "banExpires">,
  now = new Date(),
) {
  return parseAdminRole(row.role) === "admin" && isUserAccountActive(row, now);
}

function getAccountStatus(row: Pick<UserAccountRow, "banned" | "banExpires">) {
  if (isUserAccountActive(row)) {
    return "active" satisfies UserAccountStatus;
  }

  if (row.banExpires && row.banExpires > new Date()) {
    return "temporary_disabled" satisfies UserAccountStatus;
  }

  return "disabled" satisfies UserAccountStatus;
}

export function toUserAccountListItem(
  row: UserAccountRow,
): UserAccountListItem {
  const role = parseAdminRole(row.role) ?? DEFAULT_INTERNAL_ROLE;
  const status = getAccountStatus(row);

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role,
    roleLabel: getUserRoleLabel(role),
    roleScope: USER_ROLE_SCOPE[role],
    status,
    statusLabel: USER_STATUS_LABELS[status],
    updatedAt: row.updatedAt,
    updatedAtLabel: updatedAtFormatter.format(row.updatedAt),
  };
}

export async function listUserAccounts() {
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
      banReason: user.banReason,
      banExpires: user.banExpires,
      updatedAt: user.updatedAt,
    })
    .from(user)
    .orderBy(desc(user.updatedAt), asc(user.email));

  return rows.map(toUserAccountListItem);
}

function formatOptionalDate(value: Date | null) {
  return value ? updatedAtFormatter.format(value) : null;
}

function buildUserLabel(name: string | null | undefined, email: string | null | undefined) {
  return name?.trim() || email?.trim() || "Unknown user";
}

type UserAccountDetailRow = UserAccountRow & {
  image: string | null;
  emailVerified: boolean;
  createdAt: Date;
};

function toUserAccountDetail(row: UserAccountDetailRow): UserAccountDetail {
  const listItem = toUserAccountListItem(row);

  return {
    ...listItem,
    image: row.image,
    emailVerified: row.emailVerified,
    createdAt: row.createdAt,
    createdAtLabel: updatedAtFormatter.format(row.createdAt),
    banned: row.banned,
    banReason: row.banReason,
    banExpires: row.banExpires,
    banExpiresLabel: formatOptionalDate(row.banExpires),
  };
}

export async function getUserAccountDetail(userId: string) {
  const [row] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      emailVerified: user.emailVerified,
      role: user.role,
      banned: user.banned,
      banReason: user.banReason,
      banExpires: user.banExpires,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  return row ? toUserAccountDetail(row) : null;
}

function normalizeUserAuditPage(page: number | undefined) {
  if (!page || !Number.isFinite(page) || page < 1) {
    return 1;
  }

  return Math.min(Math.floor(page), MAX_USER_AUDIT_PAGE);
}

function toSnapshotRecord(value: unknown): Record<string, unknown> | null {
  if (value === null) {
    return null;
  }

  const sanitized = sanitizeUserAuditSnapshot(value);

  return sanitized && typeof sanitized === "object" && !Array.isArray(sanitized)
    ? (sanitized as Record<string, unknown>)
    : {};
}

function buildAuditSummary(
  previousSnapshot: Record<string, unknown> | null,
  newSnapshot: Record<string, unknown>,
) {
  const keys = new Set([
    ...Object.keys(previousSnapshot ?? {}),
    ...Object.keys(newSnapshot),
  ]);

  const changedKeys = Array.from(keys).filter(
    (key) =>
      JSON.stringify(previousSnapshot?.[key] ?? null) !==
      JSON.stringify(newSnapshot[key] ?? null),
  );

  return changedKeys.length > 0
    ? changedKeys.slice(0, 6).join(", ")
    : "No visible field changes";
}

function toUserAuditListItem(row: {
  id: string;
  actorUserId: string | null;
  actorEmailSnapshot: string | null;
  actorNameSnapshot: string | null;
  targetUserId: string | null;
  targetEmailSnapshot: string;
  targetNameSnapshot: string | null;
  changeType: string;
  previousSnapshot: unknown;
  newSnapshot: unknown;
  metadata: unknown;
  createdAt: Date;
}): UserAuditListItem {
  const changeType =
    (USER_AUDIT_CHANGE_TYPE_LABELS as Record<string, string>)[row.changeType]
      ? (row.changeType as UserAuditChangeType)
      : "profile_updated";
  const previousSnapshot = toSnapshotRecord(row.previousSnapshot);
  const newSnapshot = toSnapshotRecord(row.newSnapshot) ?? {};

  return {
    id: row.id,
    actorUserId: row.actorUserId,
    actorLabel: buildUserLabel(row.actorNameSnapshot, row.actorEmailSnapshot),
    targetUserId: row.targetUserId,
    targetLabel: buildUserLabel(row.targetNameSnapshot, row.targetEmailSnapshot),
    changeType,
    changeTypeLabel: USER_AUDIT_CHANGE_TYPE_LABELS[changeType],
    previousSnapshot,
    newSnapshot,
    metadata: toSnapshotRecord(row.metadata),
    summary: buildAuditSummary(previousSnapshot, newSnapshot),
    createdAt: row.createdAt,
    createdAtLabel: updatedAtFormatter.format(row.createdAt),
  };
}

export async function listUserAuditEvents({
  targetUserId,
  changeType,
  page,
}: {
  targetUserId: string;
  changeType?: UserAuditChangeType | null;
  page?: number;
}): Promise<UserAuditListResult> {
  const currentPage = normalizeUserAuditPage(page);
  const filters = [
    eq(userAuditEvents.targetUserId, targetUserId),
    changeType ? eq(userAuditEvents.changeType, changeType) : undefined,
  ].filter(Boolean);

  const rows = await db
    .select({
      id: userAuditEvents.id,
      actorUserId: userAuditEvents.actorUserId,
      actorEmailSnapshot: userAuditEvents.actorEmailSnapshot,
      actorNameSnapshot: userAuditEvents.actorNameSnapshot,
      targetUserId: userAuditEvents.targetUserId,
      targetEmailSnapshot: userAuditEvents.targetEmailSnapshot,
      targetNameSnapshot: userAuditEvents.targetNameSnapshot,
      changeType: userAuditEvents.changeType,
      previousSnapshot: userAuditEvents.previousSnapshot,
      newSnapshot: userAuditEvents.newSnapshot,
      metadata: userAuditEvents.metadata,
      createdAt: userAuditEvents.createdAt,
    })
    .from(userAuditEvents)
    .where(and(...filters))
    .orderBy(desc(userAuditEvents.createdAt))
    .limit(USER_AUDIT_PAGE_SIZE + 1)
    .offset((currentPage - 1) * USER_AUDIT_PAGE_SIZE);

  return {
    events: rows.slice(0, USER_AUDIT_PAGE_SIZE).map(toUserAuditListItem),
    page: currentPage,
    pageSize: USER_AUDIT_PAGE_SIZE,
    hasNextPage: rows.length > USER_AUDIT_PAGE_SIZE,
  };
}

export async function getUserSessionSummary(userId: string): Promise<UserSessionSummary> {
  const now = new Date();
  const rows = await db
    .select({
      createdAt: authSession.createdAt,
      updatedAt: authSession.updatedAt,
      expiresAt: authSession.expiresAt,
    })
    .from(authSession)
    .where(and(eq(authSession.userId, userId), gt(authSession.expiresAt, now)))
    .orderBy(desc(authSession.updatedAt))
    .limit(25);

  return {
    activeSessionCount: rows.length,
    sessions: rows.map((row) => ({
      createdAt: row.createdAt,
      createdAtLabel: updatedAtFormatter.format(row.createdAt),
      updatedAt: row.updatedAt,
      updatedAtLabel: updatedAtFormatter.format(row.updatedAt),
      expiresAt: row.expiresAt,
      expiresAtLabel: updatedAtFormatter.format(row.expiresAt),
    })),
  };
}

export function getDefaultCreateUserValues(): {
  name: string;
  email: string;
  role: AdminRole;
} {
  return {
    name: "",
    email: "",
    role: DEFAULT_INTERNAL_ROLE,
  };
}
