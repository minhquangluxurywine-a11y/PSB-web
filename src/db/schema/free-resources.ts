import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

const visibilityConstraint = (column: unknown) =>
  sql`${column} in ('draft', 'visible', 'hidden', 'archived')`;
const leadFormSchemaConstraint = (column: unknown) =>
  sql`${column} is null or ${column} = 'basic_free_resource_lead'`;

const freeResourceColumns = () => ({
  id: text("id").primaryKey(),
  name: text("name"),
  description: text("description"),
  fileRef: text("file_ref"),
  visibility: text("visibility").notNull().default("draft"),
  leadFormSchema: text("lead_form_schema"),
  leadFormTitle: text("lead_form_title"),
  leadFormDescription: text("lead_form_description"),
  leadFormSubmitLabel: text("lead_form_submit_label"),
  leadFormPrivacyNote: text("lead_form_privacy_note"),
});

export const freeResources = pgTable("free_resources",
  {
    ...freeResourceColumns(),
    updatedByUserId: text("updated_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    publishedByUserId: text("published_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (table) => [
    check("free_resources_visibility_check", visibilityConstraint(table.visibility)),
    check(
      "free_resources_lead_form_schema_check",
      leadFormSchemaConstraint(table.leadFormSchema),
    ),
    index("free_resources_visibility_updated_at_idx").on(
      table.visibility,
      table.updatedAt,
    ),
    index("free_resources_published_at_idx").on(table.publishedAt),
  ],
);

export const publishedFreeResources = pgTable("published_free_resources",
  {
    ...freeResourceColumns(),
    publishedByUserId: text("published_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "published_free_resources_visibility_check",
      visibilityConstraint(table.visibility),
    ),
    check(
      "published_free_resources_lead_form_schema_check",
      leadFormSchemaConstraint(table.leadFormSchema),
    ),
    index("published_free_resources_visibility_published_at_idx").on(
      table.visibility,
      table.publishedAt,
    ),
  ],
);
