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

export const mediaAssets = pgTable("media_assets",
  {
    id: text("id").primaryKey(),
    label: text("label").notNull(),
    reference: text("reference").notNull(),
    fileName: text("file_name"),
    storageKey: text("storage_key"),
    publicPath: text("public_path"),
    mediaKind: text("media_kind").notNull(),
    extension: text("extension").notNull(),
    mimeType: text("mime_type"),
    byteSize: integer("byte_size"),
    originalFileName: text("original_file_name"),
    altText: text("alt_text"),
    status: text("status").notNull().default("active"),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    updatedByUserId: text("updated_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    check(
      "media_assets_media_kind_check",
      sql`${table.mediaKind} in ('image', 'document')`,
    ),
    check(
      "media_assets_status_check",
      sql`${table.status} in ('active', 'deleted')`,
    ),
    index("media_assets_media_kind_extension_idx").on(
      table.mediaKind,
      table.extension,
    ),
    index("media_assets_status_updated_at_idx").on(table.status, table.updatedAt),
    index("media_assets_search_idx").on(
      table.label,
      table.reference,
      table.altText,
    ),
    index("media_assets_updated_at_idx").on(table.updatedAt),
  ],
);
