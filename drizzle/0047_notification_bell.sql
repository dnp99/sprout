CREATE TABLE "announcements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"title_fr" text,
	"body_fr" text,
	"title_zh_hans" text,
	"body_zh_hans" text,
	"title_zh_hant" text,
	"body_zh_hant" text,
	"href" text,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	CONSTRAINT "announcements_href_check" CHECK ("announcements"."href" ~ '^/[a-z]')
);
--> statement-breakpoint
CREATE TABLE "inbox_progress" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"read_through" timestamp with time zone,
	"cleared_through" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "inbox_progress" ADD CONSTRAINT "inbox_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "announcements_published_idx" ON "announcements" USING btree ("published_at");