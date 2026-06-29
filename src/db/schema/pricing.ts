import { sql } from "drizzle-orm";
import {
  boolean,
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
const comparisonTableKeyConstraint = (column: unknown) =>
  sql`${column} in ('full', 'quick')`;

export const servicePackages = pgTable("service_packages",
  {
    id: text("id").primaryKey(),
    name: text("name"),
    price: text("price"),
    audience: text("audience"),
    description: text("description"),
    features: jsonb("features").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    isFeatured: boolean("is_featured").notNull().default(false),
    ctaLabel: text("cta_label"),
    ctaHref: text("cta_href"),
    visibility: text("visibility").notNull().default("draft"),
    displayOrder: integer("display_order").notNull().default(0),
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
    check("service_packages_visibility_check", visibilityConstraint(table.visibility)),
    index("service_packages_visibility_order_idx").on(
      table.visibility,
      table.displayOrder,
      table.updatedAt,
    ),
    index("service_packages_published_at_idx").on(table.publishedAt),
  ],
);

export const publishedServicePackages = pgTable("published_service_packages",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    price: text("price").notNull(),
    audience: text("audience").notNull(),
    description: text("description").notNull(),
    features: jsonb("features").$type<string[]>().notNull(),
    isFeatured: boolean("is_featured").notNull(),
    ctaLabel: text("cta_label").notNull(),
    ctaHref: text("cta_href").notNull(),
    visibility: text("visibility").notNull(),
    displayOrder: integer("display_order").notNull(),
    publishedByUserId: text("published_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "published_service_packages_visibility_check",
      visibilityConstraint(table.visibility),
    ),
    index("published_service_packages_visibility_order_idx").on(
      table.visibility,
      table.displayOrder,
      table.publishedAt,
    ),
  ],
);

export const comparisonTables = pgTable("comparison_tables",
  {
    tableKey: text("table_key").primaryKey(),
    title: text("title"),
    selectedPackageIds: jsonb("selected_package_ids")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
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
    check("comparison_tables_key_check", comparisonTableKeyConstraint(table.tableKey)),
    index("comparison_tables_updated_at_idx").on(table.updatedAt),
    index("comparison_tables_published_at_idx").on(table.publishedAt),
  ],
);

export const comparisonTableRows = pgTable("comparison_table_rows",
  {
    id: text("id").primaryKey(),
    tableKey: text("table_key")
      .notNull()
      .references(() => comparisonTables.tableKey, { onDelete: "cascade" }),
    label: text("label"),
    values: jsonb("values")
      .$type<Record<string, string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    visibility: text("visibility").notNull().default("visible"),
    displayOrder: integer("display_order").notNull().default(0),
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
      "comparison_table_rows_key_check",
      comparisonTableKeyConstraint(table.tableKey),
    ),
    check(
      "comparison_table_rows_visibility_check",
      visibilityConstraint(table.visibility),
    ),
    index("comparison_table_rows_table_order_idx").on(
      table.tableKey,
      table.displayOrder,
      table.updatedAt,
    ),
    index("comparison_table_rows_visibility_idx").on(table.visibility),
  ],
);

export const publishedComparisonTables = pgTable("published_comparison_tables",
  {
    tableKey: text("table_key").primaryKey(),
    title: text("title").notNull(),
    selectedPackageIds: jsonb("selected_package_ids").$type<string[]>().notNull(),
    headers: jsonb("headers").$type<string[]>().notNull(),
    rows: jsonb("rows")
      .$type<
        {
          id: string;
          label: string;
          values: string[];
        }[]
      >()
      .notNull(),
    publishedByUserId: text("published_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "published_comparison_tables_key_check",
      comparisonTableKeyConstraint(table.tableKey),
    ),
    index("published_comparison_tables_published_at_idx").on(table.publishedAt),
  ],
);
