# Open work

What is left to do and when it counts as done. A task that is done is deleted; what it taught goes
into `lessons.md`.

## Studio carries sign-in parts nobody uses

better-auth's `jwt()` plugin still serves `/api/auth/token` and `/api/auth/jwks`, from the time when
the worker checked a JWT. Nothing reads them or the `jwks` table, and nothing uses the `passkey` table.

Done when a studio migration drops both tables, the plugin is gone from
`packages/studio/service/src/auth/auth.ts`, the two addresses answer 404, and signing in, a session
renewed after a day and signing out work as before.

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

## A deploy makes every browser fetch all scripts again

Some 300 of the 400 KB a page loads are libraries. They share a file with what three pages or more
use, and its name changes with every build. Taking all of `node_modules` apart is no way out: the
router's client imports our routes, and files that import each other in a circle do not start.

Done when a second visit after a deploy that touched no library fetches about 100 KB, and a first
visit is no slower on slow 4G than it is today.

## Two rough edges in the console

In the first seconds of a visit nothing says that a page is on its way: while its script hangs, the
address and the sidebar name the new page and the old one stays. And when a decision about several
issues is refused for some of them, that message takes the place of the one with Undo, so what did go
through can only be reopened from its tab.

Done when a page that takes longer than a second to arrive says that it is loading, and a refusal in
part still offers Undo for the rest.

## What only the real GitHub can show

Whatever writes to GitHub was built against its documentation and a stand-in. Not seen on the real one
yet: a merge queue, the asynchronous merge of a stack, auto-merge set by the bot, a required check that
ends as `neutral`, a repository or an account that is renamed or transferred.

Done when each has run once in a repository with the App installed, and what turned out different is
corrected in the code and in `docs/reviews.md`.

## A rebase that changed one file has every file read again

A rebase that leaves the change as it was has only those files read again that the base branch changed
as well. One in which the author changed a line too is read whole: one fingerprint covers all files,
though `read_change` keeps the versions of each.

Done when each file has a fingerprint of its own, and such a rebase has only those files read that
differ.

## Commands given on GitHub live in the worker's memory

`fix` and an objection are answered by the process that heard them. A worker killed in that second
forgets them, and the author has to ask again.

Done when a command is written down before the webhook is answered, as a review is, and a test that
kills the worker in between still sees the answer.

## Decisions go by a repository's name

Reviews, projects and memory follow a repository by GitHub's id. What people decide about its pull
requests stands under `owner/name` in studio: `scope` in `triage_state`, `triage_comment` and
`triage_activity`. A sync moves it after a rename, but a repository made under the name of a deleted
one begins with what was decided about the first.

Done when those rows carry GitHub's id of the repository too, a migration has filled it in, and a
repository made under the name of a deleted one begins with no decision.

## One app under several hosts is an issue for each

The same build at two addresses, one for each customer or one for each preview, opens the same
browser error once per host. Which hosts are one app is for its owner to say, and there is no setting
for it.

Done when a project names the hosts that are one app, and an error on any of them is one issue.

## A filter the API does not know is ignored

`GET /v1/logs?level=error` answers with every line, because the filter is called `levels`.

Done when a read with an API key answers 422 and names the parameter nobody knows, and a console tab
from before a deploy goes on as before.

## A query has no time limit when Postgres falls silent

A database that refuses or closes is noticed at once. One that takes a query and never answers keeps
the request that sent it, and its connection, until the socket ends. The `idleTimeout` of Bun's client
gives both up, but it counts while a query runs too: set to 2 seconds, it ends an honest one of 4. And
the deletes of the retention pass can take minutes.

Done when a request that waits for such a database is answered as an outage, its connection is given
up in both apps, long deletes and migrations still run to their end, and a test with a server that
stops answering holds it.
