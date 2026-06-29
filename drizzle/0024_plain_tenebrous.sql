CREATE TABLE "faq_page_placements" (
	"faq_id" text NOT NULL,
	"page_slug" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "faq_page_placements_pk" PRIMARY KEY("faq_id","page_slug"),
	CONSTRAINT "faq_page_placements_page_slug_check" CHECK ("faq_page_placements"."page_slug" in ('home', 'giai-phap', 'lien-he'))
);
--> statement-breakpoint
CREATE TABLE "faqs" (
	"id" text PRIMARY KEY NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"updated_by_user_id" text,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "faqs_visibility_check" CHECK ("faqs"."visibility" in ('draft', 'visible', 'hidden', 'archived')),
	CONSTRAINT "faqs_display_order_check" CHECK ("faqs"."display_order" >= 0 and "faqs"."display_order" <= 9999)
);
--> statement-breakpoint
CREATE TABLE "published_faq_page_placements" (
	"faq_id" text NOT NULL,
	"page_slug" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_faq_page_placements_pk" PRIMARY KEY("faq_id","page_slug"),
	CONSTRAINT "published_faq_page_placements_page_slug_check" CHECK ("published_faq_page_placements"."page_slug" in ('home', 'giai-phap', 'lien-he'))
);
--> statement-breakpoint
CREATE TABLE "published_faqs" (
	"id" text PRIMARY KEY NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"visibility" text DEFAULT 'draft' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_faqs_visibility_check" CHECK ("published_faqs"."visibility" in ('draft', 'visible', 'hidden', 'archived')),
	CONSTRAINT "published_faqs_display_order_check" CHECK ("published_faqs"."display_order" >= 0 and "published_faqs"."display_order" <= 9999)
);
--> statement-breakpoint
ALTER TABLE "faq_page_placements" ADD CONSTRAINT "faq_page_placements_faq_id_faqs_id_fk" FOREIGN KEY ("faq_id") REFERENCES "public"."faqs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faqs" ADD CONSTRAINT "faqs_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faqs" ADD CONSTRAINT "faqs_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "published_faq_page_placements" ADD CONSTRAINT "published_faq_page_placements_faq_id_published_faqs_id_fk" FOREIGN KEY ("faq_id") REFERENCES "public"."published_faqs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "published_faqs" ADD CONSTRAINT "published_faqs_published_by_user_id_user_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "faq_page_placements_page_slug_idx" ON "faq_page_placements" USING btree ("page_slug");--> statement-breakpoint
CREATE INDEX "faq_page_placements_faq_id_idx" ON "faq_page_placements" USING btree ("faq_id");--> statement-breakpoint
CREATE INDEX "faqs_visibility_display_order_idx" ON "faqs" USING btree ("visibility","display_order");--> statement-breakpoint
CREATE INDEX "faqs_updated_at_idx" ON "faqs" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "faqs_published_at_idx" ON "faqs" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "published_faq_page_placements_page_slug_idx" ON "published_faq_page_placements" USING btree ("page_slug");--> statement-breakpoint
CREATE INDEX "published_faq_page_placements_faq_id_idx" ON "published_faq_page_placements" USING btree ("faq_id");--> statement-breakpoint
CREATE INDEX "published_faqs_visibility_display_order_idx" ON "published_faqs" USING btree ("visibility","display_order");--> statement-breakpoint
CREATE INDEX "published_faqs_published_at_idx" ON "published_faqs" USING btree ("published_at");