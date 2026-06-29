CREATE TABLE "published_knowledge_articles" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"category_id" text NOT NULL,
	"excerpt" text NOT NULL,
	"content" text NOT NULL,
	"featured_image_ref" text NOT NULL,
	"seo_title" text NOT NULL,
	"meta_description" text NOT NULL,
	"status" text DEFAULT 'published' NOT NULL,
	"published_by_user_id" text,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_knowledge_articles_status_check" CHECK ("published_knowledge_articles"."status" in ('published', 'hidden', 'archived'))
);
--> statement-breakpoint
ALTER TABLE "knowledge_articles" DROP CONSTRAINT "knowledge_articles_status_check";--> statement-breakpoint
ALTER TABLE "published_knowledge_articles" ADD CONSTRAINT "published_knowledge_articles_category_id_knowledge_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."knowledge_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "published_knowledge_articles" ADD CONSTRAINT "published_knowledge_articles_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "published_knowledge_articles_slug_unique_idx" ON "published_knowledge_articles" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "published_knowledge_articles_status_published_at_idx" ON "published_knowledge_articles" USING btree ("status","published_at");--> statement-breakpoint
CREATE INDEX "published_knowledge_articles_category_idx" ON "published_knowledge_articles" USING btree ("category_id");--> statement-breakpoint
ALTER TABLE "knowledge_articles" ADD CONSTRAINT "knowledge_articles_status_check" CHECK ("knowledge_articles"."status" in ('draft', 'published', 'hidden', 'archived'));