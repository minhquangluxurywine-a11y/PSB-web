ALTER TABLE "published_knowledge_articles" ADD COLUMN "is_featured" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "published_knowledge_articles" ADD COLUMN "featured_order" integer;--> statement-breakpoint
CREATE INDEX "published_knowledge_articles_featured_order_idx" ON "published_knowledge_articles" USING btree ("is_featured","featured_order","published_at");