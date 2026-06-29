CREATE TABLE "free_resources" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"description" text,
	"file_ref" text,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"updated_by_user_id" text,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "free_resources_visibility_check" CHECK ("free_resources"."visibility" in ('draft', 'visible', 'hidden', 'archived'))
);
--> statement-breakpoint
CREATE TABLE "published_free_resources" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"description" text,
	"file_ref" text,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_free_resources_visibility_check" CHECK ("published_free_resources"."visibility" in ('draft', 'visible', 'hidden', 'archived'))
);
--> statement-breakpoint
ALTER TABLE "free_resources" ADD CONSTRAINT "free_resources_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "free_resources" ADD CONSTRAINT "free_resources_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "published_free_resources" ADD CONSTRAINT "published_free_resources_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "free_resources_visibility_updated_at_idx" ON "free_resources" USING btree ("visibility","updated_at");--> statement-breakpoint
CREATE INDEX "free_resources_published_at_idx" ON "free_resources" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "published_free_resources_visibility_published_at_idx" ON "published_free_resources" USING btree ("visibility","published_at");