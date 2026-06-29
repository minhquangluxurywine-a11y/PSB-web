import { sql } from "drizzle-orm";
import {
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import type { PageSectionsDraftState } from "@server/content/content.types";
import { user } from "./auth";

export const pages = pgTable("pages",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    label: text("label").notNull(),
    publicPath: text("public_path").notNull(),
    status: text("status").notNull().default("draft"),
    seoTitle: text("seo_title"),
    metaDescription: text("meta_description"),
    heroEyebrow: text("hero_eyebrow"),
    heroTitle: text("hero_title"),
    heroDescription: text("hero_description"),
    primaryCtaLabel: text("primary_cta_label"),
    primaryCtaHref: text("primary_cta_href"),
    secondaryCtaLabel: text("secondary_cta_label"),
    secondaryCtaHref: text("secondary_cta_href"),
    heroMediaRef: text("hero_media_ref"),
    sectionsDraft: jsonb("sections_draft").$type<PageSectionsDraftState>(),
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
    check(
      "pages_status_check",
      sql`${table.status} in ('draft', 'published') and (${table.status} <> 'published' or ${table.publishedAt} is not null)`,
    ),
    index("pages_status_updated_at_idx").on(table.status, table.updatedAt),
  ],
);

export const publishedPages = pgTable(
  "published_pages",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    label: text("label").notNull(),
    publicPath: text("public_path").notNull(),
    seoTitle: text("seo_title").notNull(),
    metaDescription: text("meta_description").notNull(),
    heroEyebrow: text("hero_eyebrow").notNull(),
    heroTitle: text("hero_title").notNull(),
    heroDescription: text("hero_description").notNull(),
    primaryCtaLabel: text("primary_cta_label").notNull(),
    primaryCtaHref: text("primary_cta_href").notNull(),
    secondaryCtaLabel: text("secondary_cta_label").notNull(),
    secondaryCtaHref: text("secondary_cta_href").notNull(),
    heroMediaRef: text("hero_media_ref").notNull(),
    sectionsPublished: jsonb("sections_published")
      .$type<PageSectionsDraftState>()
      .notNull(),
    publishedByUserId: text("published_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("published_pages_published_at_idx").on(table.publishedAt),
  ],
);
