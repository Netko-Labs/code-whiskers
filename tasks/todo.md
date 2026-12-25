# Open work

What is left to do and when it counts as done. A task that is done is deleted; what it taught goes
into `lessons.md`.

## Studio carries sign-in parts nobody uses

better-auth's `jwt()` plugin still serves `/api/auth/token` and `/api/auth/jwks`, from the time when
the worker checked a JWT. Nothing reads them or the `jwks` table, and nothing uses the `passkey` table.

Done when a studio migration drops both tables, the plugin is gone from
`packages/studio/service/src/auth/auth.ts`, the two addresses answer 404, and signing in, a session
renewed after a day and signing out work as before.

## `origin: null` can leave studio's ingest routes

`origin: null` in `packages/studio/api/src/routes/ingest.ts` stays for the minutes of a deploy, in
which the old worker still answers, and goes one release later.

## `LATE_TOPICS` can be emptied

The realtime topics `triage` and `repositories` each travel in a message of their own, for tabs from
before 25 December 2026, which drop a message that names a topic they do not know.

Done when no such tab can be open any more, the set in `apps/studio/src/server/realtime/constants.ts`
is empty, and `utils.test.ts` beside it still proves that a late topic would not cost an older tab the
others.

## Dependabot's pull requests need a key

`.github/workflows/dependabot-lockfile.yml` rewrites Dependabot's branches. Without the secret
`LOCKFILE_DEPLOY_KEY` GitHub holds the runs its push starts, and CI has to be dispatched by hand.

Done when the key exists (the workflow's header has the four commands), a Dependabot pull request gets
its CI run by itself, and the dispatch step, the two permissions for it and the fallbacks in `ci.yml`
are deleted.
