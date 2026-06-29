CREATE TABLE "published_faq_page_snapshots" (
	"page_slug" text PRIMARY KEY NOT NULL,
	"published_by_user_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_faq_page_snapshots_page_slug_check" CHECK ("published_faq_page_snapshots"."page_slug" in ('home', 'giai-phap', 'lien-he'))
);
--> statement-breakpoint
ALTER TABLE "published_faq_page_snapshots" ADD CONSTRAINT "published_faq_page_snapshots_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "published_faq_page_snapshots_updated_at_idx" ON "published_faq_page_snapshots" USING btree ("updated_at");