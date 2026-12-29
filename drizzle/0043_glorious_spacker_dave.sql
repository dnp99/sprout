CREATE TABLE "merchant_logos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"merchant_key" text NOT NULL,
	"image" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "merchant_logos_merchant_key_unique" UNIQUE("merchant_key")
);
--> statement-breakpoint
ALTER TABLE "bank_connections" ADD COLUMN "logos_read_at" timestamp with time zone;