CREATE TABLE "installation_request" (
	"installation_id" bigint PRIMARY KEY NOT NULL,
	"account_id" bigint,
	"login" text NOT NULL,
	"avatar_url" text,
	"account_type" text NOT NULL,
	"installed_by" text,
	"is_ignored" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
