CREATE TYPE "public"."location_quality" AS ENUM('approximate', 'near_border', 'outside_region');--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "location_quality" "location_quality";