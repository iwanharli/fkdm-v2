ALTER TABLE "reports" ADD COLUMN "reporter_location" geometry(Point,4326);--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "reporter_location_accuracy" real;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "reporter_located_at" timestamp with time zone;