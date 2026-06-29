import { randomUUID } from "node:crypto";

import { db } from "@db/client";
import { userAuditEvents } from "@db/schema/user-audit";
import type {
  UserAuditSnapshot,
  UserAuditSnapshotPayload,
} from "@db/schema/user-audit";

type UserAuditInsertClient = Pick<typeof db, "insert">;

export const USER_AUDIT_CHANGE_TYPES = [
  "created",
  "profile_updated",
  "email_updated",
  "role_updated",
  "status_updated",
  "sessions_revoked",
] as const;

export type UserAuditChangeType = (typeof USER_AUDIT_CHANGE_TYPES)[number];

export const USER_AUDIT_CHANGE_TYPE_LABELS = {
  created: "Tao tai khoan",
  profile_updated: "Cap nhat ho so",
  email_updated: "Cap nhat email",
  role_updated: "Cap nhat vai tro",
  status_updated: "Cap nhat trang thai",
  sessions_revoked: "Thu hoi phien dang nhap",
} as const satisfies Record<UserAuditChangeType, string>;

const SENSITIVE_KEY_PATTERN =
  /(password|hash|token|cookie|secret|authorization|credential|session)/i;
const SENSITIVE_VALUE_PATTERN =
  /(bearer\s+[a-z0-9._-]+|[a-z0-9_-]*session[a-z0-9_-]*=|password=|token=|secret=)/i;

interface RecordUserAuditEventInput {
  id?: string;
  actorUserId: string | null;
  actorEmailSnapshot?: string | null;
  actorNameSnapshot?: string | null;
  targetUserId: string | null;
  targetEmailSnapshot: string;
  targetNameSnapshot?: string | null;
  changeType: UserAuditChangeType;
  previousSnapshot: UserAuditSnapshot;
  newSnapshot: UserAuditSnapshotPayload;
  metadata?: UserAuditSnapshotPayload | null;
  createdAt?: Date;
}

interface RecordUserAuditEventOptions {
  dbClient?: UserAuditInsertClient;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sanitizeString(value: string) {
  return SENSITIVE_VALUE_PATTERN.test(value) ? "[redacted]" : value;
}

export function sanitizeUserAuditSnapshot(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeUserAuditSnapshot(item));
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !SENSITIVE_KEY_PATTERN.test(key))
        .map(([key, item]) => [key, sanitizeUserAuditSnapshot(item)]),
    );
  }

  if (typeof value === "string") {
    return sanitizeString(value);
  }

  return value;
}

function sanitizeSnapshotPayload(value: unknown): UserAuditSnapshotPayload {
  const sanitized = sanitizeUserAuditSnapshot(value);
  return isPlainObject(sanitized) ? sanitized : {};
}

function sanitizeNullableSnapshot(value: unknown): UserAuditSnapshot {
  if (value === null) {
    return null;
  }

  return sanitizeSnapshotPayload(value);
}

export async function recordUserAuditEvent(
  input: RecordUserAuditEventInput,
  { dbClient = db }: RecordUserAuditEventOptions = {},
) {
  const values = {
    id: input.id ?? randomUUID(),
    actorUserId: input.actorUserId,
    actorEmailSnapshot: input.actorEmailSnapshot ?? null,
    actorNameSnapshot: input.actorNameSnapshot ?? null,
    targetUserId: input.targetUserId,
    targetEmailSnapshot: input.targetEmailSnapshot,
    targetNameSnapshot: input.targetNameSnapshot ?? null,
    changeType: input.changeType,
    previousSnapshot: sanitizeNullableSnapshot(input.previousSnapshot),
    newSnapshot: sanitizeSnapshotPayload(input.newSnapshot),
    metadata: input.metadata ? sanitizeSnapshotPayload(input.metadata) : null,
    createdAt: input.createdAt ?? new Date(),
  };

  await dbClient.insert(userAuditEvents).values(values);

  return values;
}
