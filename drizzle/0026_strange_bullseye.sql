CREATE TABLE "published_team_members" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"role_title" text NOT NULL,
	"image_ref" text,
	"expertise" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"short_description" text NOT NULL,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_team_members_visibility_check" CHECK ("published_team_members"."visibility" in ('draft', 'visible', 'hidden', 'archived')),
	CONSTRAINT "published_team_members_display_order_check" CHECK ("published_team_members"."display_order" >= 0 and "published_team_members"."display_order" <= 9999)
);
--> statement-breakpoint
CREATE TABLE "published_timeline_milestones" (
	"id" text PRIMARY KEY NOT NULL,
	"period_label" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_timeline_milestones_visibility_check" CHECK ("published_timeline_milestones"."visibility" in ('draft', 'visible', 'hidden', 'archived')),
	CONSTRAINT "published_timeline_milestones_display_order_check" CHECK ("published_timeline_milestones"."display_order" >= 0 and "published_timeline_milestones"."display_order" <= 9999)
);
--> statement-breakpoint
CREATE TABLE "team_members" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"role_title" text NOT NULL,
	"image_ref" text,
	"expertise" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"short_description" text NOT NULL,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"updated_by_user_id" text,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "team_members_visibility_check" CHECK ("team_members"."visibility" in ('draft', 'visible', 'hidden', 'archived')),
	CONSTRAINT "team_members_display_order_check" CHECK ("team_members"."display_order" >= 0 and "team_members"."display_order" <= 9999)
);
--> statement-breakpoint
CREATE TABLE "timeline_milestones" (
	"id" text PRIMARY KEY NOT NULL,
	"period_label" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"updated_by_user_id" text,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "timeline_milestones_visibility_check" CHECK ("timeline_milestones"."visibility" in ('draft', 'visible', 'hidden', 'archived')),
	CONSTRAINT "timeline_milestones_display_order_check" CHECK ("timeline_milestones"."display_order" >= 0 and "timeline_milestones"."display_order" <= 9999)
);
--> statement-breakpoint
ALTER TABLE "published_team_members" ADD CONSTRAINT "published_team_members_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "published_timeline_milestones" ADD CONSTRAINT "published_timeline_milestones_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timeline_milestones" ADD CONSTRAINT "timeline_milestones_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timeline_milestones" ADD CONSTRAINT "timeline_milestones_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "published_team_members_visibility_display_order_idx" ON "published_team_members" USING btree ("visibility","display_order");--> statement-breakpoint
CREATE INDEX "published_team_members_published_at_idx" ON "published_team_members" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "published_timeline_milestones_visibility_display_order_idx" ON "published_timeline_milestones" USING btree ("visibility","display_order");--> statement-breakpoint
CREATE INDEX "published_timeline_milestones_published_at_idx" ON "published_timeline_milestones" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "team_members_visibility_display_order_idx" ON "team_members" USING btree ("visibility","display_order");--> statement-breakpoint
CREATE INDEX "team_members_updated_at_idx" ON "team_members" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "team_members_published_at_idx" ON "team_members" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "timeline_milestones_visibility_display_order_idx" ON "timeline_milestones" USING btree ("visibility","display_order");--> statement-breakpoint
CREATE INDEX "timeline_milestones_updated_at_idx" ON "timeline_milestones" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "timeline_milestones_published_at_idx" ON "timeline_milestones" USING btree ("published_at");