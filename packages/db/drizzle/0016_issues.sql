CREATE TABLE "issue_reports" (
	"report_id" uuid PRIMARY KEY NOT NULL,
	"issue_id" uuid NOT NULL,
	"score" real
);
--> statement-breakpoint
CREATE TABLE "issues" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"field_id" uuid,
	"title" text NOT NULL,
	"kind" text DEFAULT 'kegiatan' NOT NULL,
	"summary" text,
	"actors" text[] DEFAULT '{}' NOT NULL,
	"aspects" text[] DEFAULT '{}' NOT NULL,
	"keywords" text[] DEFAULT '{}' NOT NULL,
	"provider" text DEFAULT 'template' NOT NULL,
	"named_size" integer DEFAULT 0 NOT NULL,
	"named_at" timestamp with time zone,
	"first_at" timestamp with time zone NOT NULL,
	"last_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "issue_reports" ADD CONSTRAINT "issue_reports_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_reports" ADD CONSTRAINT "issue_reports_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_field_id_categories_id_fk" FOREIGN KEY ("field_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "issue_reports_issue_id_index" ON "issue_reports" USING btree ("issue_id");--> statement-breakpoint
CREATE INDEX "issues_last_at_index" ON "issues" USING btree ("last_at");