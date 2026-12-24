ALTER TABLE "saved_query" ADD COLUMN "is_shared" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "saved_query" ADD COLUMN "installation_id" bigint;--> statement-breakpoint
ALTER TABLE "saved_query" ADD CONSTRAINT "saved_query_installation_id_organization_installation_id_fk" FOREIGN KEY ("installation_id") REFERENCES "public"."organization"("installation_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "saved_query_installation" ON "saved_query" USING btree ("installation_id");