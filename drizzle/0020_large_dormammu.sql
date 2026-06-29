CREATE TABLE "leads" (
	"id" text PRIMARY KEY NOT NULL,
	"full_name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"source" text DEFAULT 'contact' NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"field" text,
	"budget" text,
	"submitted_payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "leads_status_check" CHECK ("leads"."status" in ('new', 'contacted', 'consulting', 'won', 'unqualified'))
);
--> statement-breakpoint
CREATE INDEX "idx_leads_status_created_at" ON "leads" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "idx_leads_source_created_at" ON "leads" USING btree ("source","created_at");--> statement-breakpoint
CREATE INDEX "idx_leads_field" ON "leads" USING btree ("field");--> statement-breakpoint
CREATE INDEX "idx_leads_budget" ON "leads" USING btree ("budget");--> statement-breakpoint
CREATE INDEX "idx_leads_created_at" ON "leads" USING btree ("created_at");