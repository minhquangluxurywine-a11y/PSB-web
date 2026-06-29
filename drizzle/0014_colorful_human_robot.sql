CREATE TABLE "comparison_table_rows" (
	"id" text PRIMARY KEY NOT NULL,
	"table_key" text NOT NULL,
	"label" text,
	"values" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"visibility" text DEFAULT 'visible' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"updated_by_user_id" text,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "comparison_table_rows_key_check" CHECK ("comparison_table_rows"."table_key" in ('full', 'quick')),
	CONSTRAINT "comparison_table_rows_visibility_check" CHECK ("comparison_table_rows"."visibility" in ('draft', 'visible', 'hidden', 'archived'))
);
--> statement-breakpoint
CREATE TABLE "comparison_tables" (
	"table_key" text PRIMARY KEY NOT NULL,
	"title" text,
	"selected_package_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_by_user_id" text,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "comparison_tables_key_check" CHECK ("comparison_tables"."table_key" in ('full', 'quick'))
);
--> statement-breakpoint
CREATE TABLE "published_comparison_tables" (
	"table_key" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"selected_package_ids" jsonb NOT NULL,
	"headers" jsonb NOT NULL,
	"rows" jsonb NOT NULL,
	"published_by_user_id" text,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_comparison_tables_key_check" CHECK ("published_comparison_tables"."table_key" in ('full', 'quick'))
);
--> statement-breakpoint
ALTER TABLE "comparison_table_rows" ADD CONSTRAINT "comparison_table_rows_table_key_comparison_tables_table_key_fk" FOREIGN KEY ("table_key") REFERENCES "public"."comparison_tables"("table_key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_table_rows" ADD CONSTRAINT "comparison_table_rows_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_table_rows" ADD CONSTRAINT "comparison_table_rows_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_tables" ADD CONSTRAINT "comparison_tables_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comparison_tables" ADD CONSTRAINT "comparison_tables_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "published_comparison_tables" ADD CONSTRAINT "published_comparison_tables_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "comparison_table_rows_table_order_idx" ON "comparison_table_rows" USING btree ("table_key","display_order","updated_at");--> statement-breakpoint
CREATE INDEX "comparison_table_rows_visibility_idx" ON "comparison_table_rows" USING btree ("visibility");--> statement-breakpoint
CREATE INDEX "comparison_tables_updated_at_idx" ON "comparison_tables" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "comparison_tables_published_at_idx" ON "comparison_tables" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "published_comparison_tables_published_at_idx" ON "published_comparison_tables" USING btree ("published_at");