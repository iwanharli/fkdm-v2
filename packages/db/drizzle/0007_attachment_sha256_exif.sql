ALTER TABLE "report_attachments" ADD COLUMN "sha256" text;--> statement-breakpoint
ALTER TABLE "report_attachments" ADD COLUMN "exif" jsonb;