CREATE TABLE "user_audit_events" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_user_id" text,
	"actor_email_snapshot" text,
	"actor_name_snapshot" text,
	"target_user_id" text,
	"target_email_snapshot" text NOT NULL,
	"target_name_snapshot" text,
	"change_type" text NOT NULL,
	"previous_snapshot" jsonb,
	"new_snapshot" jsonb NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_audit_events" ADD CONSTRAINT "user_audit_events_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_audit_events" ADD CONSTRAINT "user_audit_events_target_user_id_user_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_audit_events_created_at_idx" ON "user_audit_events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "user_audit_events_target_created_at_idx" ON "user_audit_events" USING btree ("target_user_id","created_at");--> statement-breakpoint
CREATE INDEX "user_audit_events_actor_created_at_idx" ON "user_audit_events" USING btree ("actor_user_id","created_at");--> statement-breakpoint
CREATE INDEX "user_audit_events_change_type_idx" ON "user_audit_events" USING btree ("change_type");