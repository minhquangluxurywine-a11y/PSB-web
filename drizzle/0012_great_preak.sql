CREATE TABLE "published_pages" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"label" text NOT NULL,
	"public_path" text NOT NULL,
	"seo_title" text NOT NULL,
	"meta_description" text NOT NULL,
	"hero_eyebrow" text NOT NULL,
	"hero_title" text NOT NULL,
	"hero_description" text NOT NULL,
	"primary_cta_label" text NOT NULL,
	"primary_cta_href" text NOT NULL,
	"secondary_cta_label" text NOT NULL,
	"secondary_cta_href" text NOT NULL,
	"hero_media_ref" text NOT NULL,
	"sections_published" jsonb NOT NULL,
	"published_by_user_id" text,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_pages_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "published_pages" ADD CONSTRAINT "published_pages_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "published_pages_published_at_idx" ON "published_pages" USING btree ("published_at");