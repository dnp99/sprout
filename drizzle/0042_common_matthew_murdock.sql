CREATE TABLE "budget_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid,
	"income_source_id" uuid,
	"month" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "budget_changes_one_subject" CHECK ("budget_changes"."category_id" IS NULL OR "budget_changes"."income_source_id" IS NULL),
	CONSTRAINT "budget_changes_nonnegative" CHECK ("budget_changes"."amount_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "budget_changes" ADD CONSTRAINT "budget_changes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_changes" ADD CONSTRAINT "budget_changes_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_changes" ADD CONSTRAINT "budget_changes_income_source_id_income_sources_id_fk" FOREIGN KEY ("income_source_id") REFERENCES "public"."income_sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "budget_changes_user_idx" ON "budget_changes" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "budget_changes_category_month_uq" ON "budget_changes" USING btree ("category_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "budget_changes_income_month_uq" ON "budget_changes" USING btree ("income_source_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "budget_changes_limit_month_uq" ON "budget_changes" USING btree ("user_id","month") WHERE "budget_changes"."category_id" IS NULL AND "budget_changes"."income_source_id" IS NULL;