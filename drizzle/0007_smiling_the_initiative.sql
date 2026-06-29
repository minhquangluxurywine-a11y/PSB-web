CREATE TABLE "published_site_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"company_name" text NOT NULL,
	"short_name" text NOT NULL,
	"slogan" text NOT NULL,
	"description" text NOT NULL,
	"hotline" text NOT NULL,
	"email" text NOT NULL,
	"address" text NOT NULL,
	"working_hours" text NOT NULL,
	"online_support_hours" text NOT NULL,
	"response_commitment" text NOT NULL,
	"zalo_url" text NOT NULL,
	"facebook_url" text NOT NULL,
	"logo_ref" text NOT NULL,
	"favicon_ref" text NOT NULL,
	"default_seo_title" text NOT NULL,
	"default_meta_description" text NOT NULL,
	"published_by_user_id" text,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "published_site_settings" ADD CONSTRAINT "published_site_settings_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;