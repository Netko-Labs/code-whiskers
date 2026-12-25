# Open work

What is left to do and when it counts as done. A task that is done is deleted; what it taught goes
into `lessons.md`.

## Hints name the bot by its handle

The bot answers to `GITHUB_BOT_HANDLE`, but some of its texts say `@code-whiskers` whatever that is
set to: how to use `remember`, how to get a push reviewed again (`review/render/constants.ts`,
`review/coverage.ts`, `mcp/values.ts`, `mcp/gap.ts`), Settings → AI reviewer and the console's hint on
a finding. A 🚀 also passes on the words `@code-whiskers fix`, which an instance with another handle
does not take for a command. `mentions/failure.ts` does it right.

Done when an instance with another handle reads its own in every one of these, the console has it from
the instance and not from a constant, and a test with another handle proves the comments, the MCP
answers and the 🚀.

## Studio carries sign-in parts nobody uses

better-auth's `jwt()` plugin still serves `/api/auth/token` and `/api/auth/jwks`, from the time when
the worker checked a JWT. Nothing reads them or the `jwks` table, and nothing uses the `passkey` table.

Done when a studio migration drops both tables, the plugin is gone from
`packages/studio/service/src/auth/index.ts`, the two addresses answer 404, and signing in, a session
renewed after a day and signing out work as before.

## The worker answers CORS for nobody

No page asks the worker: the console reads through studio, and studio answers the browsers that post
errors from other origins. What is left is the variable `CORS`, its field in the config, and the hook,
the preflight route and the exception for `OPTIONS` in `packages/whiskers/api/src`.

Done when those are gone, and a deploy later the `origin: null` in
`packages/studio/api/src/routes/ingest.ts`, which keeps the worker's own headers out of the answer.
`whiskers-proxy.test.ts` still proves that a page on another origin can send errors.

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
