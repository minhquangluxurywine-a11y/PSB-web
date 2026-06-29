import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

const visibilityConstraint = (column: unknown) =>
  sql`${column} in ('draft', 'visible', 'hidden', 'archived')`;
const pageSlugConstraint = (column: unknown) =>
  sql`${column} in ('home', 'giai-phap', 'lien-he')`;
const displayOrderConstraint = (column: unknown) =>
  sql`${column} >= 0 and ${column} <= 9999`;

const faqColumns = () => ({
  id: text("id").primaryKey(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  visibility: text("visibility").notNull().default("draft"),
  displayOrder: integer("display_order").notNull().default(0),
});

export const faqs = pgTable("faqs",
  {
    ...faqColumns(),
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
    check("faqs_visibility_check", visibilityConstraint(table.visibility)),
    check("faqs_display_order_check", displayOrderConstraint(table.displayOrder)),
    index("faqs_visibility_display_order_idx").on(
      table.visibility,
      table.displayOrder,
    ),
    index("faqs_updated_at_idx").on(table.updatedAt),
    index("faqs_published_at_idx").on(table.publishedAt),
  ],
);

export const faqPagePlacements = pgTable("faq_page_placements",
  {
    faqId: text("faq_id")
      .notNull()
      .references(() => faqs.id, { onDelete: "cascade" }),
    pageSlug: text("page_slug").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [table.faqId, table.pageSlug],
      name: "faq_page_placements_pk",
    }),
    check(
      "faq_page_placements_page_slug_check",
      pageSlugConstraint(table.pageSlug),
    ),
    index("faq_page_placements_page_slug_idx").on(table.pageSlug),
    index("faq_page_placements_faq_id_idx").on(table.faqId),
  ],
);

export const publishedFaqs = pgTable("published_faqs",
  {
    ...faqColumns(),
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
    check("published_faqs_visibility_check", visibilityConstraint(table.visibility)),
    check(
      "published_faqs_display_order_check",
      displayOrderConstraint(table.displayOrder),
    ),
    index("published_faqs_visibility_display_order_idx").on(
      table.visibility,
      table.displayOrder,
    ),
    index("published_faqs_published_at_idx").on(table.publishedAt),
  ],
);

export const publishedFaqPagePlacements = pgTable("published_faq_page_placements",
  {
    faqId: text("faq_id")
      .notNull()
      .references(() => publishedFaqs.id, { onDelete: "cascade" }),
    pageSlug: text("page_slug").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [table.faqId, table.pageSlug],
      name: "published_faq_page_placements_pk",
    }),
    check(
      "published_faq_page_placements_page_slug_check",
      pageSlugConstraint(table.pageSlug),
    ),
    index("published_faq_page_placements_page_slug_idx").on(table.pageSlug),
    index("published_faq_page_placements_faq_id_idx").on(table.faqId),
  ],
);

export const publishedFaqPageSnapshots = pgTable("published_faq_page_snapshots",
  {
    pageSlug: text("page_slug").primaryKey().notNull(),
    publishedByUserId: text("published_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "published_faq_page_snapshots_page_slug_check",
      pageSlugConstraint(table.pageSlug),
    ),
    index("published_faq_page_snapshots_updated_at_idx").on(table.updatedAt),
  ],
);
