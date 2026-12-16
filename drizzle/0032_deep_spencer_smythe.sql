CREATE TABLE "group_category_personal_maps" (
	"user_id" uuid NOT NULL,
	"group_category_id" uuid NOT NULL,
	"personal_category_id" uuid NOT NULL,
	CONSTRAINT "group_category_personal_maps_user_id_group_category_id_pk" PRIMARY KEY("user_id","group_category_id")
);
--> statement-breakpoint
CREATE TABLE "group_member_personal_prefs" (
	"member_id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"show_option" boolean DEFAULT true NOT NULL,
	"last_checked" boolean DEFAULT true NOT NULL,
	"add_from_others" boolean DEFAULT true NOT NULL,
	"default_category_id" uuid
);
--> statement-breakpoint
CREATE TABLE "group_personal_notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"group_id" uuid,
	"kind" text NOT NULL,
	"merchant" text NOT NULL,
	"group_name" text NOT NULL,
	"seen_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transaction_group_links" (
	"transaction_id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"group_id" uuid,
	"group_entry_id" uuid,
	"origin" text NOT NULL,
	"share_basis" jsonb NOT NULL,
	"detached_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "group_category_personal_maps" ADD CONSTRAINT "group_category_personal_maps_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_category_personal_maps" ADD CONSTRAINT "group_category_personal_maps_group_category_id_group_categories_id_fk" FOREIGN KEY ("group_category_id") REFERENCES "public"."group_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_category_personal_maps" ADD CONSTRAINT "group_category_personal_maps_personal_category_id_categories_id_fk" FOREIGN KEY ("personal_category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_member_personal_prefs" ADD CONSTRAINT "group_member_personal_prefs_member_id_group_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."group_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_member_personal_prefs" ADD CONSTRAINT "group_member_personal_prefs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_member_personal_prefs" ADD CONSTRAINT "group_member_personal_prefs_default_category_id_categories_id_fk" FOREIGN KEY ("default_category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_personal_notices" ADD CONSTRAINT "group_personal_notices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_personal_notices" ADD CONSTRAINT "group_personal_notices_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction_group_links" ADD CONSTRAINT "transaction_group_links_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction_group_links" ADD CONSTRAINT "transaction_group_links_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction_group_links" ADD CONSTRAINT "transaction_group_links_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction_group_links" ADD CONSTRAINT "transaction_group_links_group_entry_id_group_entries_id_fk" FOREIGN KEY ("group_entry_id") REFERENCES "public"."group_entries"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "group_personal_notices_user_idx" ON "group_personal_notices" USING btree ("user_id","seen_at");--> statement-breakpoint
CREATE UNIQUE INDEX "transaction_group_links_user_entry_uq" ON "transaction_group_links" USING btree ("user_id","group_entry_id");--> statement-breakpoint
CREATE INDEX "transaction_group_links_group_idx" ON "transaction_group_links" USING btree ("group_id");