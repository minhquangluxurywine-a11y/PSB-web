CREATE TABLE "media_assets" (
	"id" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"reference" text NOT NULL,
	"media_kind" text NOT NULL,
	"extension" text NOT NULL,
	"alt_text" text,
	"created_by_user_id" text,
	"updated_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_assets_media_kind_check" CHECK ("media_assets"."media_kind" in ('image', 'document'))
);
--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "media_assets_updated_at_idx" ON "media_assets" USING btree ("updated_at");