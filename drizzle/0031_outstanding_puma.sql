CREATE TABLE "group_income_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "group_entries" ADD COLUMN "income_source_id" uuid;--> statement-breakpoint
ALTER TABLE "group_income_sources" ADD CONSTRAINT "group_income_sources_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "group_income_source_name_idx" ON "group_income_sources" USING btree ("group_id",lower("name"));--> statement-breakpoint
ALTER TABLE "group_entries" ADD CONSTRAINT "group_entries_income_source_id_group_income_sources_id_fk" FOREIGN KEY ("income_source_id") REFERENCES "public"."group_income_sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_entries" ADD CONSTRAINT "group_income_source_kind" CHECK ("group_entries"."income_source_id" IS NULL OR "group_entries"."kind" = 'income');