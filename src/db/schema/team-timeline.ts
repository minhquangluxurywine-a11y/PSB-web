import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

const visibilityConstraint = (column: unknown) =>
  sql`${column} in ('draft', 'visible', 'hidden', 'archived')`;
const displayOrderConstraint = (column: unknown) =>
  sql`${column} >= 0 and ${column} <= 9999`;

const lifecycleColumns = () => ({
  visibility: text("visibility").notNull().default("draft"),
  displayOrder: integer("display_order").notNull().default(0),
});

const draftMetadataColumns = () => ({
  updatedByUserId: text("updated_by_user_id").references(() => user.id, {
    onDelete: "set null",
  }),
  publishedByUserId: text("published_by_user_id").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
});

const publishedMetadataColumns = () => ({
  publishedByUserId: text("published_by_user_id").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

const teamMemberContentColumns = () => ({
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  roleTitle: text("role_title").notNull(),
  imageRef: text("image_ref"),
  expertise: jsonb("expertise").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  shortDescription: text("short_description").notNull(),
  ...lifecycleColumns(),
});

const timelineContentColumns = () => ({
  id: text("id").primaryKey(),
  periodLabel: text("period_label").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  ...lifecycleColumns(),
});

export const teamMembers = pgTable("team_members",
  {
    ...teamMemberContentColumns(),
    ...draftMetadataColumns(),
  },
  (table) => [
    check("team_members_visibility_check", visibilityConstraint(table.visibility)),
    check(
      "team_members_display_order_check",
      displayOrderConstraint(table.displayOrder),
    ),
    index("team_members_visibility_display_order_idx").on(
      table.visibility,
      table.displayOrder,
    ),
    index("team_members_updated_at_idx").on(table.updatedAt),
    index("team_members_published_at_idx").on(table.publishedAt),
  ],
);

export const publishedTeamMembers = pgTable("published_team_members",
  {
    ...teamMemberContentColumns(),
    ...publishedMetadataColumns(),
  },
  (table) => [
    check(
      "published_team_members_visibility_check",
      visibilityConstraint(table.visibility),
    ),
    check(
      "published_team_members_display_order_check",
      displayOrderConstraint(table.displayOrder),
    ),
    index("published_team_members_visibility_display_order_idx").on(
      table.visibility,
      table.displayOrder,
    ),
    index("published_team_members_published_at_idx").on(table.publishedAt),
  ],
);

export const timelineMilestones = pgTable("timeline_milestones",
  {
    ...timelineContentColumns(),
    ...draftMetadataColumns(),
  },
  (table) => [
    check(
      "timeline_milestones_visibility_check",
      visibilityConstraint(table.visibility),
    ),
    check(
      "timeline_milestones_display_order_check",
      displayOrderConstraint(table.displayOrder),
    ),
    index("timeline_milestones_visibility_display_order_idx").on(
      table.visibility,
      table.displayOrder,
    ),
    index("timeline_milestones_updated_at_idx").on(table.updatedAt),
    index("timeline_milestones_published_at_idx").on(table.publishedAt),
  ],
);

export const publishedTimelineMilestones = pgTable("published_timeline_milestones",
  {
    ...timelineContentColumns(),
    ...publishedMetadataColumns(),
  },
  (table) => [
    check(
      "published_timeline_milestones_visibility_check",
      visibilityConstraint(table.visibility),
    ),
    check(
      "published_timeline_milestones_display_order_check",
      displayOrderConstraint(table.displayOrder),
    ),
    index("published_timeline_milestones_visibility_display_order_idx").on(
      table.visibility,
      table.displayOrder,
    ),
    index("published_timeline_milestones_published_at_idx").on(table.publishedAt),
  ],
);
