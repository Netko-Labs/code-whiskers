CREATE TABLE "usage_day" (
	"day" date NOT NULL,
	"kind" text NOT NULL,
	"project_id" text DEFAULT '' NOT NULL,
	"count" bigint NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "usage_day_day_kind_project_id_pk" PRIMARY KEY("day","kind","project_id")
);
--> statement-breakpoint
ALTER TABLE "log_line" ADD COLUMN "environment" text;--> statement-breakpoint
ALTER TABLE "log_line" ADD COLUMN "version" text;--> statement-breakpoint
ALTER TABLE "log_line" ADD COLUMN "owner" text;--> statement-breakpoint
ALTER TABLE "span" ADD COLUMN "environment" text;--> statement-breakpoint
ALTER TABLE "span" ADD COLUMN "version" text;--> statement-breakpoint
ALTER TABLE "span" ADD COLUMN "owner" text;