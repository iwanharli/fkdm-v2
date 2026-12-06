-- NIK is stored as plain text (decision 2026-12-07); the table is still empty.
ALTER TABLE "member_profiles" DROP CONSTRAINT IF EXISTS "member_profiles_nikHash_unique";
--> statement-breakpoint
ALTER TABLE "member_profiles" DROP COLUMN "nik_encrypted";
--> statement-breakpoint
ALTER TABLE "member_profiles" DROP COLUMN "nik_hash";
--> statement-breakpoint
ALTER TABLE "member_profiles" ADD COLUMN "nik" text;
--> statement-breakpoint
CREATE INDEX "member_profiles_nik_index" ON "member_profiles" USING btree ("nik");
