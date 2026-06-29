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

const leadStatusConstraint = (column: unknown) =>
  sql`${column} in ('new', 'contacted', 'consulting', 'won', 'unqualified')`;

export const leads = pgTable("leads",
  {
    id: text("id").primaryKey(),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    source: text("source").notNull().default("contact"),
    status: text("status").notNull().default("new"),
    field: text("field"),
    budget: text("budget"),
    submittedPayload: jsonb("submitted_payload")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("leads_status_check", leadStatusConstraint(table.status)),
    index("idx_leads_status_created_at").on(table.status, table.createdAt),
    index("idx_leads_source_created_at").on(table.source, table.createdAt),
    index("idx_leads_field").on(table.field),
    index("idx_leads_budget").on(table.budget),
    index("idx_leads_created_at").on(table.createdAt),
  ],
);

export const leadNotes = pgTable(
  "lead_notes",
  {
    id: text("id").primaryKey(),
    leadId: text("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_lead_notes_lead_created_at").on(table.leadId, table.createdAt),
  ],
);

export const leadStatusHistory = pgTable(
  "lead_status_history",
  {
    id: text("id").primaryKey(),
    leadId: text("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    previousStatus: text("previous_status"),
    newStatus: text("new_status").notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "lead_status_history_previous_status_check",
      sql`${table.previousStatus} is null or ${leadStatusConstraint(table.previousStatus)}`,
    ),
    check("lead_status_history_new_status_check", leadStatusConstraint(table.newStatus)),
    index("idx_lead_status_history_lead_created_at").on(
      table.leadId,
      table.createdAt,
    ),
  ],
);
