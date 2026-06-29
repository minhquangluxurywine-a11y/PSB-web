import {
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

export const siteSettings = pgTable("site_settings", {
  id: text("id").primaryKey(),
  companyName: text("company_name").notNull(),
  shortName: text("short_name").notNull(),
  slogan: text("slogan").notNull(),
  description: text("description").notNull(),
  hotline: text("hotline").notNull(),
  email: text("email").notNull(),
  address: text("address").notNull(),
  workingHours: text("working_hours").notNull(),
  onlineSupportHours: text("online_support_hours").notNull(),
  responseCommitment: text("response_commitment").notNull(),
  zaloUrl: text("zalo_url"),
  facebookUrl: text("facebook_url"),
  logoRef: text("logo_ref"),
  faviconRef: text("favicon_ref"),
  defaultSeoTitle: text("default_seo_title"),
  defaultMetaDescription: text("default_meta_description"),
  updatedByUserId: text("updated_by_user_id").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const publishedSiteSettings = pgTable("published_site_settings", {
  id: text("id").primaryKey(),
  companyName: text("company_name").notNull(),
  shortName: text("short_name").notNull(),
  slogan: text("slogan").notNull(),
  description: text("description").notNull(),
  hotline: text("hotline").notNull(),
  email: text("email").notNull(),
  address: text("address").notNull(),
  workingHours: text("working_hours").notNull(),
  onlineSupportHours: text("online_support_hours").notNull(),
  responseCommitment: text("response_commitment").notNull(),
  zaloUrl: text("zalo_url").notNull(),
  facebookUrl: text("facebook_url").notNull(),
  logoRef: text("logo_ref").notNull(),
  faviconRef: text("favicon_ref").notNull(),
  defaultSeoTitle: text("default_seo_title").notNull(),
  defaultMetaDescription: text("default_meta_description").notNull(),
  publishedByUserId: text("published_by_user_id").references(() => user.id, {
    onDelete: "set null",
  }),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
});
