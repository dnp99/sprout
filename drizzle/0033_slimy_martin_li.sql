CREATE TABLE "group_entry_split_values" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"value" integer NOT NULL,
	CONSTRAINT "group_entry_split_value_nonnegative" CHECK ("group_entry_split_values"."value" >= 0)
);
--> statement-breakpoint
CREATE TABLE "group_entry_splits" (
	"entry_id" uuid PRIMARY KEY NOT NULL,
	"group_id" uuid NOT NULL,
	"method" text NOT NULL,
	CONSTRAINT "group_entry_split_method" CHECK ("group_entry_splits"."method" IN ('percentage', 'amount', 'shares'))
);
--> statement-breakpoint
ALTER TABLE "group_entry_split_values" ADD CONSTRAINT "group_entry_split_values_entry_id_group_entry_splits_entry_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."group_entry_splits"("entry_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_entry_split_values" ADD CONSTRAINT "group_entry_split_values_member_id_group_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."group_members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_entry_splits" ADD CONSTRAINT "group_entry_splits_entry_id_group_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."group_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_entry_splits" ADD CONSTRAINT "group_entry_splits_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "group_entry_split_member_uq" ON "group_entry_split_values" USING btree ("entry_id","member_id");--> statement-breakpoint
CREATE INDEX "group_entry_splits_group_idx" ON "group_entry_splits" USING btree ("group_id");