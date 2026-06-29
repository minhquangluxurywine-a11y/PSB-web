import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

const visibilityConstraint = (column: unknown) =>
  sql`${column} in ('visible', 'hidden', 'archived')`;

const articleStatusConstraint = (column: unknown) =>
  sql`${column} in ('draft', 'published', 'hidden', 'archived')`;

const publishedArticleStatusConstraint = (column: unknown) =>
  sql`${column} in ('published', 'hidden', 'archived')`;

export const knowledgeCategories = pgTable("knowledge_categories",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    nameKey: text("name_key").notNull(),
    slug: text("slug").notNull(),
    visibility: text("visibility").notNull().default("visible"),
    displayOrder: integer("display_order").notNull().default(0),
    updatedByUserId: text("updated_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("knowledge_categories_visibility_check", visibilityConstraint(table.visibility)),
    uniqueIndex("knowledge_categories_slug_unique_idx").on(table.slug),
    uniqueIndex("knowledge_categories_name_key_unique_idx").on(table.nameKey),
    index("knowledge_categories_visibility_order_idx").on(
      table.visibility,
      table.displayOrder,
      table.updatedAt,
    ),
    index("knowledge_categories_slug_idx").on(table.slug),
    index("knowledge_categories_name_key_idx").on(table.nameKey),
  ],
);

export const knowledgeArticles = pgTable("knowledge_articles",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    categoryId: text("category_id").notNull().references(() => knowledgeCategories.id, {
      onDelete: "restrict",
    }),
    excerpt: text("excerpt").notNull(),
    content: text("content").notNull(),
    featuredImageRef: text("featured_image_ref").notNull(),
    seoTitle: text("seo_title").notNull(),
    metaDescription: text("meta_description").notNull(),
    status: text("status").notNull().default("draft"),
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
    check("knowledge_articles_status_check", articleStatusConstraint(table.status)),
    uniqueIndex("knowledge_articles_slug_unique_idx").on(table.slug),
    index("knowledge_articles_status_updated_idx").on(
      table.status,
      table.updatedAt,
    ),
    index("knowledge_articles_category_idx").on(table.categoryId),
    index("knowledge_articles_slug_idx").on(table.slug),
    index("knowledge_articles_published_at_idx").on(table.publishedAt),
  ],
);

export const publishedKnowledgeArticles = pgTable("published_knowledge_articles",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    categoryId: text("category_id").notNull().references(() => knowledgeCategories.id, {
      onDelete: "restrict",
    }),
    excerpt: text("excerpt").notNull(),
    content: text("content").notNull(),
    featuredImageRef: text("featured_image_ref").notNull(),
    seoTitle: text("seo_title").notNull(),
    metaDescription: text("meta_description").notNull(),
    status: text("status").notNull().default("published"),
    isFeatured: boolean("is_featured").notNull().default(false),
    featuredOrder: integer("featured_order"),
    publishedByUserId: text("published_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "published_knowledge_articles_status_check",
      publishedArticleStatusConstraint(table.status),
    ),
    uniqueIndex("published_knowledge_articles_slug_unique_idx").on(table.slug),
    index("published_knowledge_articles_status_published_at_idx").on(
      table.status,
      table.publishedAt,
    ),
    index("published_knowledge_articles_featured_order_idx").on(
      table.isFeatured,
      table.featuredOrder,
      table.publishedAt,
    ),
    index("published_knowledge_articles_category_idx").on(table.categoryId),
  ],
);
