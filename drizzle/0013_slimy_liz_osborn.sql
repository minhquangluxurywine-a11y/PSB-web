CREATE TABLE "published_service_packages" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"price" text NOT NULL,
	"audience" text NOT NULL,
	"description" text NOT NULL,
	"features" jsonb NOT NULL,
	"is_featured" boolean NOT NULL,
	"cta_label" text NOT NULL,
	"cta_href" text NOT NULL,
	"visibility" text NOT NULL,
	"display_order" integer NOT NULL,
	"published_by_user_id" text,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_service_packages_visibility_check" CHECK ("published_service_packages"."visibility" in ('draft', 'visible', 'hidden', 'archived'))
);
--> statement-breakpoint
CREATE TABLE "service_packages" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"price" text,
	"audience" text,
	"description" text,
	"features" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"cta_label" text,
	"cta_href" text,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"updated_by_user_id" text,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "service_packages_visibility_check" CHECK ("service_packages"."visibility" in ('draft', 'visible', 'hidden', 'archived'))
);
--> statement-breakpoint
ALTER TABLE "published_service_packages" ADD CONSTRAINT "published_service_packages_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_packages" ADD CONSTRAINT "service_packages_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_packages" ADD CONSTRAINT "service_packages_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "published_service_packages_visibility_order_idx" ON "published_service_packages" USING btree ("visibility","display_order","published_at");--> statement-breakpoint
CREATE INDEX "service_packages_visibility_order_idx" ON "service_packages" USING btree ("visibility","display_order","updated_at");--> statement-breakpoint
CREATE INDEX "service_packages_published_at_idx" ON "service_packages" USING btree ("published_at");