CREATE TABLE "knowledge_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"name_key" text NOT NULL,
	"slug" text NOT NULL,
	"visibility" text DEFAULT 'visible' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"updated_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "knowledge_categories_visibility_check" CHECK ("knowledge_categories"."visibility" in ('visible', 'hidden', 'archived'))
);
--> statement-breakpoint
ALTER TABLE "knowledge_categories" ADD CONSTRAINT "knowledge_categories_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_categories_slug_unique_idx" ON "knowledge_categories" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "knowledge_categories_name_key_unique_idx" ON "knowledge_categories" USING btree ("name_key");--> statement-breakpoint
CREATE INDEX "knowledge_categories_visibility_order_idx" ON "knowledge_categories" USING btree ("visibility","display_order","updated_at");--> statement-breakpoint
CREATE INDEX "knowledge_categories_slug_idx" ON "knowledge_categories" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "knowledge_categories_name_key_idx" ON "knowledge_categories" USING btree ("name_key");