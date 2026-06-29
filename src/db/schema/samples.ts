import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

const visibilityConstraint = (column: unknown) =>
  sql`${column} in ('draft', 'visible', 'hidden', 'archived')`;

const sampleWebsiteColumns = () => ({
  id: text("id").primaryKey(),
  name: text("name"),
  industry: text("industry"),
  priceFrom: text("price_from"),
  shortDescription: text("short_description"),
  thumbnailRef: text("thumbnail_ref"),
  desktopImageRef: text("desktop_image_ref"),
  mobileImageRef: text("mobile_image_ref"),
  demoHref: text("demo_href"),
  quoteCtaLabel: text("quote_cta_label"),
  quoteCtaHref: text("quote_cta_href"),
  visibility: text("visibility").notNull().default("draft"),
  displayOrder: integer("display_order").notNull().default(0),
});

export const sampleWebsites = pgTable("sample_websites",
  {
    ...sampleWebsiteColumns(),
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
    check("sample_websites_visibility_check", visibilityConstraint(table.visibility)),
    index("sample_websites_visibility_order_idx").on(
      table.visibility,
      table.displayOrder,
      table.updatedAt,
    ),
    index("sample_websites_industry_idx").on(table.industry),
    index("sample_websites_published_at_idx").on(table.publishedAt),
  ],
);

export const publishedSampleWebsites = pgTable("published_sample_websites",
  {
    ...sampleWebsiteColumns(),
    publishedByUserId: text("published_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "published_sample_websites_visibility_check",
      visibilityConstraint(table.visibility),
    ),
    index("published_sample_websites_visibility_order_idx").on(
      table.visibility,
      table.displayOrder,
      table.publishedAt,
    ),
    index("published_sample_websites_industry_idx").on(table.industry),
  ],
);
