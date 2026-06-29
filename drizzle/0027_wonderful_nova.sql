ALTER TABLE "media_assets" ADD COLUMN "file_name" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "storage_key" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "public_path" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "mime_type" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "byte_size" integer;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "original_file_name" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "media_assets_media_kind_extension_idx" ON "media_assets" USING btree ("media_kind","extension");--> statement-breakpoint
CREATE INDEX "media_assets_status_updated_at_idx" ON "media_assets" USING btree ("status","updated_at");--> statement-breakpoint
CREATE INDEX "media_assets_search_idx" ON "media_assets" USING btree ("label","reference","alt_text");--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_status_check" CHECK ("media_assets"."status" in ('active', 'deleted'));