ALTER TABLE "free_resources" ADD COLUMN "lead_form_schema" text;--> statement-breakpoint
ALTER TABLE "free_resources" ADD COLUMN "lead_form_title" text;--> statement-breakpoint
ALTER TABLE "free_resources" ADD COLUMN "lead_form_description" text;--> statement-breakpoint
ALTER TABLE "free_resources" ADD COLUMN "lead_form_submit_label" text;--> statement-breakpoint
ALTER TABLE "free_resources" ADD COLUMN "lead_form_privacy_note" text;--> statement-breakpoint
ALTER TABLE "published_free_resources" ADD COLUMN "lead_form_schema" text;--> statement-breakpoint
ALTER TABLE "published_free_resources" ADD COLUMN "lead_form_title" text;--> statement-breakpoint
ALTER TABLE "published_free_resources" ADD COLUMN "lead_form_description" text;--> statement-breakpoint
ALTER TABLE "published_free_resources" ADD COLUMN "lead_form_submit_label" text;--> statement-breakpoint
ALTER TABLE "published_free_resources" ADD COLUMN "lead_form_privacy_note" text;--> statement-breakpoint
ALTER TABLE "free_resources" ADD CONSTRAINT "free_resources_lead_form_schema_check" CHECK ("free_resources"."lead_form_schema" is null or "free_resources"."lead_form_schema" = 'basic_free_resource_lead');--> statement-breakpoint
ALTER TABLE "published_free_resources" ADD CONSTRAINT "published_free_resources_lead_form_schema_check" CHECK ("published_free_resources"."lead_form_schema" is null or "published_free_resources"."lead_form_schema" = 'basic_free_resource_lead');