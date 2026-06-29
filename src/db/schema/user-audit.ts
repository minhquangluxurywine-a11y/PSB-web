import { sql } from "drizzle-orm";
import {
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

export type UserAuditSnapshotPayload = Record<string, unknown>;
export type UserAuditSnapshot = UserAuditSnapshotPayload | null;

export const userAuditEvents = pgTable(
  "user_audit_events",
  {
    id: text("id").primaryKey(),
    actorUserId: text("actor_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    actorEmailSnapshot: text("actor_email_snapshot"),
    actorNameSnapshot: text("actor_name_snapshot"),
    targetUserId: text("target_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    targetEmailSnapshot: text("target_email_snapshot").notNull(),
    targetNameSnapshot: text("target_name_snapshot"),
    changeType: text("change_type").notNull(),
    previousSnapshot: jsonb("previous_snapshot").$type<UserAuditSnapshot>(),
    newSnapshot: jsonb("new_snapshot").$type<UserAuditSnapshotPayload>().notNull(),
    metadata: jsonb("metadata").$type<UserAuditSnapshotPayload>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "user_audit_events_change_type_check",
      sql`${table.changeType} in ('created', 'profile_updated', 'email_updated', 'role_updated', 'status_updated', 'sessions_revoked')`,
    ),
    index("user_audit_events_created_at_idx").on(table.createdAt),
    index("user_audit_events_target_created_at_idx").on(
      table.targetUserId,
      table.createdAt,
    ),
    index("user_audit_events_actor_created_at_idx").on(
      table.actorUserId,
      table.createdAt,
    ),
    index("user_audit_events_change_type_idx").on(table.changeType),
  ],
);
