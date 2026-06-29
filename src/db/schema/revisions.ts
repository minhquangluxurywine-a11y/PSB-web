import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

export type RevisionSnapshotPayload = Record<string, unknown>;
export type RevisionSnapshot = RevisionSnapshotPayload | null;

export const revisions = pgTable("revisions",
  {
    id: text("id").primaryKey(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    entityLabel: text("entity_label").notNull(),
    changeType: text("change_type").notNull(),
    previousSnapshot: jsonb("previous_snapshot").$type<RevisionSnapshot>(),
    newSnapshot: jsonb("new_snapshot").$type<RevisionSnapshotPayload>().notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("revisions_created_at_idx").on(table.createdAt),
    index("revisions_entity_type_created_at_idx").on(
      table.entityType,
      table.createdAt,
    ),
    index("revisions_entity_lookup_idx").on(
      table.entityType,
      table.entityId,
      table.createdAt,
    ),
  ],
);
