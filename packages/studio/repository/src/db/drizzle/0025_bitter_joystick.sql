-- The studio this one replaces is still at work. For an App that was installed anew it moves the notes and
-- then the decisions, and an edit takes a note before it writes it: this waits for both, holding nothing.
LOCK TABLE "memory_note" IN EXCLUSIVE MODE;--> statement-breakpoint
ALTER TABLE "triage_state" ADD COLUMN "memory_note_id" uuid;--> statement-breakpoint
-- An `ignore` on GitHub wrote the dismissal and, apart from it, a note about that one file: the title, then the reason.
UPDATE "triage_state" AS "finding" SET "memory_note_id" = (
  SELECT "note"."id"
  FROM "memory_note" AS "note"
  JOIN "repository" AS "repo" ON "repo"."id" = "note"."repository_id"
  WHERE "note"."kind" = 'dont_flag'
    AND "note"."source" = 'review'
    AND cardinality("note"."paths") = 1
    AND lower("repo"."owner" || '/' || "repo"."name") = lower("finding"."scope")
    AND (
      "note"."paths"[1] || ':' || "note"."body" = "finding"."item_ref"
      OR starts_with("note"."paths"[1] || ':' || "note"."body", "finding"."item_ref" || ' — ')
    )
  ORDER BY "note"."status" = 'active' DESC, "note"."created_at" DESC
  LIMIT 1
)
WHERE "finding"."item_kind" = 'finding';--> statement-breakpoint
-- A finding brought back before the two were tied left its note standing, and reviews still go by that.
WITH "left_standing" AS (
  UPDATE "memory_note" AS "note" SET "status" = 'retired', "updated_at" = now()
  WHERE "note"."status" = 'active'
    AND EXISTS (SELECT FROM "triage_state" WHERE "memory_note_id" = "note"."id")
    AND NOT EXISTS (
      SELECT FROM "triage_state" WHERE "memory_note_id" = "note"."id" AND "status" <> 'open'
    )
  RETURNING "note"."id", "note"."installation_id", jsonb_build_object(
    'id', "note"."id",
    'installationId', "note"."installation_id",
    'repositoryId', "note"."repository_id",
    'kind', "note"."kind",
    'body', "note"."body",
    'paths', "note"."paths",
    'source', "note"."source",
    'sourceUrl', "note"."source_url",
    'authorUserId', "note"."author_user_id",
    'authorLabel', "note"."author_label"
  ) AS "snapshot"
)
INSERT INTO "memory_activity"
  ("id", "installation_id", "note_id", "action", "actor_label", "before", "after")
SELECT gen_random_uuid(), "installation_id", "id", 'retired', 'whiskers',
  "snapshot" || '{"status": "active"}', "snapshot" || '{"status": "retired"}'
FROM "left_standing";
