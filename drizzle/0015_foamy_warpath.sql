CREATE TABLE "published_sample_websites" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"industry" text,
	"price_from" text,
	"short_description" text,
	"thumbnail_ref" text,
	"desktop_image_ref" text,
	"mobile_image_ref" text,
	"demo_href" text,
	"quote_cta_label" text,
	"quote_cta_href" text,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"published_by_user_id" text,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_sample_websites_visibility_check" CHECK ("published_sample_websites"."visibility" in ('draft', 'visible', 'hidden', 'archived'))
);
--> statement-breakpoint
CREATE TABLE "sample_websites" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"industry" text,
	"price_from" text,
	"short_description" text,
	"thumbnail_ref" text,
	"desktop_image_ref" text,
	"mobile_image_ref" text,
	"demo_href" text,
	"quote_cta_label" text,
	"quote_cta_href" text,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"updated_by_user_id" text,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "sample_websites_visibility_check" CHECK ("sample_websites"."visibility" in ('draft', 'visible', 'hidden', 'archived'))
);
--> statement-breakpoint
ALTER TABLE "published_sample_websites" ADD CONSTRAINT "published_sample_websites_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sample_websites" ADD CONSTRAINT "sample_websites_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sample_websites" ADD CONSTRAINT "sample_websites_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "published_sample_websites_visibility_order_idx" ON "published_sample_websites" USING btree ("visibility","display_order","published_at");--> statement-breakpoint
CREATE INDEX "published_sample_websites_industry_idx" ON "published_sample_websites" USING btree ("industry");--> statement-breakpoint
CREATE INDEX "sample_websites_visibility_order_idx" ON "sample_websites" USING btree ("visibility","display_order","updated_at");--> statement-breakpoint
CREATE INDEX "sample_websites_industry_idx" ON "sample_websites" USING btree ("industry");--> statement-breakpoint
CREATE INDEX "sample_websites_published_at_idx" ON "sample_websites" USING btree ("published_at");