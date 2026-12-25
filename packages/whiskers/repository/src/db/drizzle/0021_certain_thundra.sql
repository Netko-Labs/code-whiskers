-- Not the DROP and CREATE drizzle-kit writes for this: ingest would wait while both tables are read
-- whole. Whatever touches the two takes "log_line" first, and so does this.
ALTER INDEX "log_line_timestamp_brin" SET (autosummarize = true);--> statement-breakpoint
ALTER INDEX "span_start_time_brin" SET (autosummarize = true);
