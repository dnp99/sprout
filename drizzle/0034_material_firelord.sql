CREATE TABLE "password_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_hash" text NOT NULL,
	"ip_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "password_attempts_account_created_idx" ON "password_attempts" USING btree ("account_hash","created_at");--> statement-breakpoint
CREATE INDEX "password_attempts_ip_created_idx" ON "password_attempts" USING btree ("ip_hash","created_at");--> statement-breakpoint
CREATE INDEX "password_attempts_created_idx" ON "password_attempts" USING btree ("created_at");