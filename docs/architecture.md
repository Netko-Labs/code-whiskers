# Architecture

Who owns what, every table, how the parts work together, what runs in the background, and where the
limits are. What the reviewer does for the people on a pull request is in
[`reviews.md`](reviews.md), how to run an instance in the [README](../README.md).

| Part | Sections |
| --- | --- |
| The two apps | [The one rule](#the-one-rule) · [Between the two apps](#between-the-two-apps) · [Routes](#routes) · [Console pages](#console-pages) |
| Data | [Studio's tables](#studios-tables) · [Whiskers' tables](#whiskers-tables) · [Postgres](#postgres) |
| Access and decisions | [Who gets in](#who-gets-in) · [Decisions about issues](#decisions-about-issues) · [Alerts](#alerts) |
| Reviews | [The life of a review](#the-life-of-a-review) · [The fix loop](#the-fix-loop) · [Review providers](#review-providers) |
| Incoming data | [Errors](#errors) · [Releases](#releases) · [Logs and traces](#logs-and-traces) |
| Operation | [Background work](#background-work) · [Deploying](#deploying) · [Known limits](#known-limits) · [Not built](#not-built) |

## The one rule

> **Studio owns what a person creates or decides. Whiskers owns what machines produce at volume.**

The test for any table: *if this database vanished, would somebody have to enter something again?*
Yes: studio. It fills up again by itself: whiskers. One thing breaks the rule. Projects and their
client keys are made by people and live in whiskers, because ingest checks a key on every event.

A team runs CodeWhiskers for itself, against its own GitHub accounts. That shapes the design:

- There is no billing, plan, seat or quota. A limit is a setting of whoever runs the instance.
- It has to run on a modest box beside its own Postgres. So there is no broker, no cache server and
  no second kind of store, and defaults fit a team of ten with a handful of repositories.
- `installation_id` says which GitHub account something belongs to. It narrows what is shown and is
  no wall: every member sees every approved account.

## Between the two apps

```
                    studio, the source of truth            whiskers, the worker
                 ┌──────────────────────────┐            ┌────────────────────┐
  people ───────▶│ accounts, access, memory │── /v1 ────▶│ reviews, findings, │
  agents         │ decisions, alert rules,  │─ /internal▶│ projects, issues,  │
  apps           │ keys, settings           │◀─ /api/ ───│ events, releases,  │
                 └──────────────────────────┘  internal  │ logs, spans        │
                          studio's database              └────────────────────┘
                                                          whiskers' database
```

**Neither opens the other's database.** Studio asks the worker on `/v1/*`, and on `/internal/*` for
what no browser or script may ask. The worker asks studio on `/api/internal/*`. Ids of the other
side (`installation_id`, `repository_id`, `project_id`, an issue's or a review's) are plain values
without a foreign key, so a row has to read well when what it names is gone.

**What only the other may store, each sends there.** Whiskers sends a dismissal made on GitHub, a
note it learned, an alert to deliver, and an installation or a project studio has not met. Studio
sends a decision about a finding, and the review, reply or merge a coding agent asks for. One thing
is stored on both sides: an issue's lifecycle, which studio decides and ingest acts on.

**One token, both ways.** Both apps hold the same `INTERNAL_TOKEN` and present it as
`authorization: Bearer …`; the other side compares it in constant time, and without a token
`/api/internal/*`, `/v1/*` and `/internal/*` stay closed. On `/v1/*` studio puts it in place of
whatever the browser or script sent, once it knows who they are and that they may read.
`/internal/*` is never forwarded. Webhooks, errors, OTLP and deploys pass through with their
sender's own key, byte for byte, because the worker checks their signature. The worker's `/health`
says in `checks.token` whether the token it was shown is its own, and Settings → General names two
apps that hold different ones. A shared secret rather than a pair of keys, because one operator sets
up both.

**What the worker remembers of studio** is what a webhook may not wait for: approved installations
and the reviewer's settings, for a minute. What a pause has to change at once, and what people
decided and taught, every review asks for afresh.

**Live updates.** Whoever changes something announces its topic, never the data. The worker gathers
topics for a second and posts them to `/api/internal/events`; studio's own go straight to the bus in
its process. `/realtime`, a Nitro WebSocket bound to the session and checked for its `Origin`,
passes them on at once, then at most once a second, and the console asks the matching queries again.

| Topic | Says that this changed |
| --- | --- |
| `reviews` | A review or a pull request, or a decision about a finding |
| `issues` | An issue, a release or a deploy; or an issue was resolved, archived or reopened |
| `logs`, `traces` | Lines or spans came in |
| `triage` | Somebody decided, assigned or commented, whatever it was about |
| `repositories` | A switch of a repository: whether and how it is reviewed, or who merges |
| `alerts` | A rule, a destination or a firing |
| `memory` | A note |

**A tab outlives a deploy**, so an answer keeps to what its reader knows. The browser parses
strictly, and one unknown word would empty a list. `GET /v1/reviews`, `/v1/reviews/:id/pull-request`
and `/v1/repositories` therefore return the statuses named in `?status=`, and without it `pending`,
`running`, `completed` and `failed`; `/v1/pull-requests` takes them for the review it calls
`latest`. For the same reason a topic from after the first release of `/realtime` goes out in a
message of its own (`LATE_TOPICS`): an older tab drops that one and still hears the others.

## Routes

Studio has the public address. What it answers itself:

| Route | |
| --- | --- |
| `/api/auth/*` | better-auth: sign-in with GitHub, sessions |
| `/api/me`, `/api/orgs`, `/api/repositories`, `/api/installations`, `/api/members` | Who somebody is, what GitHub lets them see, which accounts are in |
| `/api/triage`, `/api/memory`, `/api/alerts`, `/api/integrations`, `/api/saved-queries`, `/api/keys` | What people decide and set up |
| `/api/instance` | Name, health, storage, limits, the reviewer's settings and keys |
| `/api/mcp` | The MCP server for coding agents |
| `/api/internal/*` | For the worker alone |
| `/realtime` | The console's WebSocket |
| `/api/health`, `/api/monitor` | Whether it is well; the console's own error reports |

The MCP server keeps no session and opens no stream: it answers each `POST`, which may have 256 KB,
and anything else gets a 405.

What it hands to the worker: `/webhooks/*`, `/api/:projectId/envelope|store` (Sentry SDKs, from any
origin), `/api/:projectId/deploys`, `/otlp/*`, and `/v1/*` for a member's session or API key. When
the worker does not answer, studio says 503, which makes GitHub and an exporter send again.

Under `/v1` a key may only `GET`; a write needs a session. There as under `/api`, a write that a page
of another origin asked for is refused: studio's own are `BASE_URL` and `TRUSTED_ORIGINS`.

A body may have 25 MiB, as much as GitHub's largest webhook; past that studio answers 413 on every
route. Its own routes, sign-in and a deploy report take 1 MiB (`withBodyLimit`), and ingest has
limits of its own ([errors](#errors), [logs and traces](#logs-and-traces)).

The worker's `/v1`, the way studio and scripts read it:

| Under `/v1` | |
| --- | --- |
| `overview`, `instance`, `usage` | What happened in a range; what is stored and whether reviews keep up; rows per day |
| `pull-requests`, `repositories`, `reviews`, `reviews/:id`, `reviews/:id/pull-request` | Reviews and their findings |
| `reviews/pr/:owner/:repo/:number`, `…/brief`, `POST reviews/rerun` | The verdict contract, the merge brief, another review |
| `hotspots`, `hotspots/findings` | Findings per directory |
| `issues`, `issues/environments`, `issues/:id` with `/events`, `/events/:eventId`, `/latest-event`, `/suspect-commits` | Errors |
| `releases`, `releases/detail`, `releases/issues`, `releases/deploys` | Releases |
| `logs`, `logs/volume`, `log-patterns`, `traces`, `traces/stats`, `traces/:id`, `traces/:id/context`, `services`, `services/stats`, `telemetry/latest` | Logs and traces |
| `projects`, `projects/:id` with `/repository`, `/test-event`, `/keys`, `/keys/:keyId` | Projects and client keys, writes included |

`projectId` takes up to 200 ids on every read, and more are refused with a 422 rather than answered
in part. A text with a NUL in it, or a date outside what Postgres knows, gets a 422 with the reason
from either app.

Between the apps:

| Studio asks the worker | |
| --- | --- |
| `/internal/issues/lifecycle` | Take a decision about issues |
| `/internal/reviews/recompute` | A finding was dismissed or brought back: weigh the verdict again |
| `/internal/loop/status`, `/review`, `/readiness`, `/reply`, `/merge` | What the MCP tools need |
| `/internal/reviewer`, `/internal/reviewer/test` | Which settings are in force and where from; one tiny question to each model |
| `/internal/github/access` | What a GitHub account can reach through the App |
| `/internal/alerts/preview`, `/internal/alerts/projects` | How often a rule would have fired; the projects default rules are for |

| The worker asks studio, under `/api/internal` | |
| --- | --- |
| `installation`, `installations`, `installations/removed` | May it act on this one; one it has not met; one that is gone |
| `repository` | Is it reviewed, and which paths are docs |
| `reviewer` | Settings, limits and decrypted keys |
| `memory`, `memory/used`, `suppressions`, `findings/dismiss` | Notes and decisions for a review, and those made on GitHub |
| `alert-rules`, `alert-rules/:id/fire`, `alert-rules/:id/quiet`, `alert-rules/evaluated` | Rules to evaluate, and what came of it |
| `issues/transition`, `projects/created`, `projects/deleted` | An issue came back; a project came or went |
| `events` | Topics for the consoles |

`suppressions` answers a thousand decisions at a time, newest first. The header
`x-suppressions-next` names the `after` of the next page, and the worker reads on until there is
none.

## Console pages

| Page | Studio | Whiskers |
| --- | --- | --- |
| Overview | `triage_state` `triage_activity` `alert_firing` | `review` `issue` `event` `deploy` |
| Inbox, Assigned to me, Snoozed | `triage_state` `triage_activity` `triage_comment` `alert_rule` `alert_firing` | `pull_request` `review` `issue` `log_line` |
| Issues, Regressions | `triage_state` `triage_activity` `triage_comment` `saved_query` | `issue` `event` `release_commit` |
| Releases | | `release` `deploy` `release_commit` `issue` `event` |
| Alerts | `alert_rule` `alert_firing` `integration` | the counts a rule's preview shows |
| Pull requests | `triage_state` | `pull_request` `review` `finding` |
| Repositories | `repository` `organization` | `review` |
| Codebase map | | `finding`, CODEOWNERS from GitHub |
| Memory | `memory_note` `memory_activity` | |
| Live logs, Traces | `saved_query` | `log_line` `span` |
| Services | | `log_line` `span` |
| Saved queries | `saved_query` | |
| Projects | | `project` `project_key` |
| Integrations | `organization` `integration` `api_key` | `project`: when each signal last came |
| Settings | `setting` `organization` `installation_request` `organization_member` `api_key` | `usage_day`, sizes and counts |

`?scope=owner/name` shows one repository: its reviews, and the telemetry of every project linked to
it. `?scope=project:<id>` is a project without a repository, and `?org=<login>` a whole account. A
repository or project picked beside an account is narrower and wins; one of another account is
dropped from the address.

## Studio's tables

Columns and types are in `packages/studio/domain/src/db`. Here is what they mean where the name does
not say it.

### Accounts

`user`, `session`, `account` and `verification` belong to better-auth, `user.github_login` to us:
better-auth copies name and picture from GitHub once, at the first sign-in, and the GitHub sync
writes all three on every load of the console, so a rename shows. `jwks` and `passkey` are left from
better-auth plugins nothing asks any more.

better-auth counts requests per address and path. A team shares one address, so reading a session is
not counted (`AUTH_RATE_LIMIT`). Only an answer that says there is no session signs somebody out.

### GitHub

**`organization`** is an account the App is installed on, keyed by `installation_id`. `account_id`
is GitHub's id of the account, by which a reinstall is recognized; a login can change hands.
`synced_at` is the last time GitHub listed it for somebody. `uninstalled_at` is set by the
`installation` webhook, and cleared when a sync lists it or the account installs the App anew.

**`organization_member`** says which signed-in people belong to which account. GitHub decides: on a
personal account its owner, in an organization whoever collaborates on one of the installed
repositories. Being able to read a public one is not enough.

**`installation_request`** is an installation nobody approved: who installed it, and `is_ignored`.
It is kept apart from `organization` because every read of that table takes its rows for approved.
It goes when the account is approved or the App is removed there.

**`repository`** has GitHub's id as its key. The sync writes what GitHub says and never the
settings: `is_watched` (reviews), `is_docs_only_skipped` with `docs_paths`, and
`is_agent_merge_allowed` (off by default). A row goes only when its installation no longer holds the
repository, never because one member cannot see it.

### Memory

**`memory_note`** is what the reviewer knows about a codebase, in 3 to 600 characters.

| Column | |
| --- | --- |
| `repository_id`, `paths` | Where it applies: no repository is the whole account, no path every file. A path is a glob, and also a name as it is spelled, so `app/[slug]/page.tsx` means that file |
| `kind` | `rule`, `preference`, `dont_flag`, `context` or `lesson` |
| `source`, `source_url`, `author_user_id`, `author_label` | A person, a review, a fix or an agent; the pull request or commit; a user, or a GitHub login, `whiskers` or an agent's name |
| `status` | `active` or `retired` |
| `uses`, `last_used_at` | How often a review was told |
| `search` | Full text of `body`, generated, with a GIN index |

A note applies as soon as it is written, and people audit afterwards. The worker asks for a
repository's notes with the title and the changed paths of the pull request, keeps those whose paths
match, and tells the reviewer the best matches, each kind in room of its own
([sizes](reviews.md#team-memory)). A lesson is one note however often its bug returns: its text
carries no commit, `source_url` does.

**`memory_activity`** keeps every change with the note `before` and `after` it, and who made it. It
has no foreign key to the note, so a deletion can be undone. An undo puts back what that one change
took: a retired note stays retired when an older edit is undone, and a deleted one returns only
through the change that deleted it. It is a change itself. The route answers 409 with the reason
when the change was already undone, or its note or repository is gone.

### Decisions

**`triage_state`** is one decision about something a machine produced, unique per `scope`,
`item_kind` and `item_ref`.

| Column | |
| --- | --- |
| `scope` | `owner/repo`, or `project:<id>` |
| `item_kind`, `item_ref` | `issue` or `review` with the worker's row id, `log` with the hash of a pattern, `finding` with `file:title`, which survives a second review |
| `status` | `open`, `resolved`, `archived`, `snoozed` or `dismissed`; an issue is one of the first three. A row from before 5 October 2026 may say `approved` or `tracked`, which counts as done |
| `assignee_user_id`, `snoozed_until`, `note` | The note says why a finding was dismissed; the reviewer is told |
| `resolve_mode`, `archive_mode`, `archive_value`, `mirrored_at` | Issues only, see [Decisions about issues](#decisions-about-issues) |
| `memory_note_id` | The `dont_flag` note that came with a finding ignored on GitHub |

`GET /api/triage` answers with the 2,000 newest decisions on somebody's repositories and as many on
projects. What is still assigned, snoozed or archived until a date comes on top, so only old
finished ones are left out.

A finding ignored on GitHub and its note stand and fall together. Studio stores both in one
transaction and locks the decision first, the note second, whichever way a change comes. The answer
to a change, a deletion or an undo names the findings that went along
(`findings: { status, count }`, null when none did), and the console says that they are open or
dismissed again. GitHub may deliver an `ignore` days late, so the message says when it was typed
(`saidAt`): one that is older than the decision to bring the finding back gets a 409, and the bot
says so on the conversation.

**`triage_comment`** holds comments. **`triage_activity`** is the timeline: what somebody did
(`actor_user_id`, null for the worker) and `data`, such as the release a regression came with. A
finding has none; its review shows the dismissal.

### Alerting

**`alert_rule`**: when a trigger fires and the filters hold, tell the destinations.

| Column | |
| --- | --- |
| `triggers` | `new_issue`, `issue_regressed` (these two combine), `issue_frequency`, `error_rate`, `review_failed`, `blocking_review`, `needs_human`, `mergeable` |
| `project_ids`, `environment`, `release`, `min_level` | Filters. No project means every project of the account; a level is a floor |
| `threshold`, `window_minutes` | For the two rates: so many events in so many minutes |
| `notify_all`, `destination_ids` | Every destination of the account, or these |
| `action_interval_minutes` | At most one alert per subject in 5, 30, 60, 180 or 1,440 minutes |
| `default_for` | The project this rule was created for, one per project and account |
| `state` | `armed`; `firing` while a rate holds; `muted` by a person or a disconnect; `waiting` for a first destination |
| `last_evaluated_at` | How far the worker has read |

**`alert_firing`** is one alert that went out: rule, trigger, subject, the words, and `deliveries`
with the outcome per destination. `status` is `delivered`, `partial`, `failed`, or `undelivered`
when there was nobody to tell or attempts are still being made. Kept for 90 days. What the interval
held back is not recorded.

**`integration`** is a destination: Slack, Discord or a webhook. Its address is a credential, so it
is stored encrypted and never read back; `url_host` is what the console shows. Deleting one takes it
out of every rule.

### Keys, views and settings

**`api_key`** keeps the hash of a key, its first characters, and its scope: `read`, or `loop` for
what changes a pull request. A key is as good as its owner's access.

**`saved_query`** is a page's whole search under a name. A shared one opens for every member of its
account, and only its owner changes it. `tab`, `query` and `service` are how older ones were saved.

**`setting`** has one row per knob. A missing row means the default.

| Key | |
| --- | --- |
| `instance.name` | |
| `instance.limits` | Reviews at once, days to keep errors, days to keep logs and traces |
| `reviewer.settings` | Provider, models, effort, turns, budget |
| `reviewer.credential.<NAME>` | One provider key, encrypted with `ENCRYPTION_KEY` |
| `github.approved_installations` | Who gets in |

An empty field takes the worker's variable, then the default. The worker says of every value in
force which of the three set it. While studio does not answer it keeps to the last answer, and
without one it deletes no telemetry: rows a setting wanted kept would be gone.

## Whiskers' tables

Columns and types are in `packages/whiskers/domain/src/db`.

### Projects

**`project`** is an app that sends. `id` is the number in its DSN, from the sequence
`project_id_seq`: Sentry SDKs need a number, and a sequence never hands out a deleted project's
again. `repository` (`owner/name`) puts its errors, logs and spans under that repository;
`repository_linked_at` is when that last changed. `last_event_at`, `last_log_at` and `last_span_at`
say when each signal last came, written every ten seconds at most; the console's test event does not
count. `public_key` is the one key a project had before `project_key`, and nothing reads it.

**`project_key`** is a client key: `sentry_key` for an SDK, `x-codewhiskers-key` or a bearer for an
exporter. Every enabled one works and a disabled one gets a 401. The last enabled one cannot be
deleted, only disabled, which pauses ingest. `last_used_at` is written once a minute at most.

Deleting a project turns its keys off first, because events that keep coming would hold its row, and
on again if the deletion fails. Issues, events, releases, logs and spans go with it. Studio is told
and drops the decisions under `project:<id>`, the firings, and the rules that watched nothing else.

### Pull requests and reviews

**`pull_request`** is GitHub's latest word on one, unique by `owner`, `repo` and `number`.
`updated_at` is GitHub's clock, so an older word that comes late changes nothing. `synced_at` is
null while `state` is a guess: the row was made from old reviews, or GitHub does not show the pull
request. A repository heard of under a new name has its rows here and in `review` renamed.

**`review`** is one review of one commit.

| Column | |
| --- | --- |
| `status` | `pending`, `running`, `completed`, `failed`, or `superseded` when something newer took its place |
| `head_sha`, `base_ref`, `diff_scope`, `delta_from` | What was read: `full`, `delta` since the sha in `delta_from`, or `docs`, which asked no model |
| `verdict`, `loop_verdict`, `round` | What GitHub was told; where the loop stands; which round it was |
| `fixed_since_last_round`, `withdrawn_since_last_round` | Finding ids |
| `summary`, `unread_files`, `remarks` | A summary that starts with `Partial review` when parts were skipped; the files no model read; what else the reviewer did not know |
| `memory_applied`, `memory_skipped` | The notes it was given, and those that did not fit |
| `model`, `verify_model`, `turns`, `cost_usd` and the token counts | A null cost means the provider named none, which is not free |
| `created_at`, `started_at`, `heartbeat_at`, `completed_at` | Asked for, left the queue, last seen alive, done |

**`finding`** belongs to a review. A review holds every finding that is open at its commit: new
ones, repeated ones, and blockers of earlier rounds that nothing settled. `fingerprint` is the id
that survives the rounds, `since_round` where it began, `done_when` what settles it, `evidence` the
lines it quotes with any token in them masked, and `thread_url` its conversation. For a blocker of
an earlier round `recheck` says `open` or `unchecked`, and `recheck_reason` what is missing or why
nobody could tell.

### Errors

**`issue`** groups events, unique by `project_id` and `fingerprint`. `first_release` is kept here
because the event it came with is the first one retention deletes. `culprit` is the top frame of the
app's own code in the newest event that had one. The columns of the lifecycle mirror what studio
decided: `status`, `resolved_at`, `resolved_in_release`, `archived_until`, and
`archive_until_events` and `archive_until_users`, which are totals to reach. `regressed_at` and
`unarchived_at` are the last time a resolve did not hold and an archive ran out; a later decision
keeps both.

**`event`** is one error as the SDK sent it, unique by `project_id` and `event_id`, so a retry is
stored once. `user_key` is a hash of the user's id, else email, else IP: counting people needs no
more. `payload` is everything the SDK sent until the event expires. The console hides the values of
credentials and any card number when it shows one.

**`release`** is a version of a project, made by the first event that names it or by a deploy.
`repository` and `commit_sha` may be null: the project's repository counts then, and a version that
looks like a sha. **`deploy`** says that a release went to an environment, and the newest per
environment is what runs there. **`release_commit`** is a commit the release brought, with its files
and pull request; `commits_synced_at` on the release says that they were read.

### Logs, traces and usage

**`log_line`** and **`span`** are append-only and deleted by age. `environment`, `version` and
`owner` come from the exporter's resource and are columns, because the console filters and groups by
them. A service has no table: it is whatever name the rows carry. A span's start keeps microseconds,
which put the spans of a short trace in order.

**`usage_day`** counts what was stored per UTC day, kind and project. It outlives the rows and the
project. A counted day has a row even at zero, so a day without one is unknown. A count never
shrinks.

## Postgres

Both databases are plain Postgres 17; whiskers' is the one that grows.

- **Time is a BRIN index** on `log_line.timestamp` and `span.start_time`: a few pages for the whole
  table where a btree grows with every row. It does not order, so a list reads the newest slice of
  its window first and widens it until the page is full.
- **Every query gets a plan of its own.** The worker connects with
  `plan_cache_mode=force_custom_plan`. Postgres otherwise settles on one plan after five runs of a
  statement, without looking at the time window: over three million spans a week of traces took 600
  ms instead of 13.
- **Sessions are in UTC**, in both apps: timestamps carry no zone and are read back as UTC, `now()`
  included.
- **What JSON it takes** is checked on the way in. Characters Postgres refuses are dropped, and a
  value nested deeper than 100 levels is cut: Postgres stores one nested by the thousands, and then
  fails every query that opens it.

## Who gets in

Anyone with a GitHub account can sign in and anyone can install a public App, so neither is access.
Access is a membership in an account that a member of this instance **approved**.
`hasInstanceAccess` is the one check, behind sessions, API keys, `/realtime` and the MCP server;
somebody known without access gets a 403 with `reason: "no-instance-access"`.

- **The first installation approves itself.** Until somebody connects GitHub there is no member to
  ask, so the oldest installation the first sync brings is the approved one. Every later one waits
  in Settings → GitHub until a member approves or ignores it.
- **The gate is where it is written.** The sync drops what is not approved before it reaches
  `organization`, `organization_member` or `repository`. An account whose approval was taken back
  keeps its rows there without members, so a read that does not start from a member asks
  `isApprovedInstallation`.
- **The worker asks before it acts** on a webhook or a reaction. A yes counts for a minute, a no
  never. While studio is silent, its last clear answer stands. An installation studio does not know
  is posted to it; a removal it did not hear is a lost webhook, which GitHub is asked for again.
- **GitHub is asked again** on every load of the console, and for each membership once a day, so an
  API key does not outlive its owner's access. When GitHub does not answer for an account, nothing
  about it changes.
- **A reinstall is the same account.** It gets a new `installation_id`, and the next sync moves
  everything over from the old one: approval, members, memory, rules, destinations, saved queries
  and decisions.
- **An approval can be taken back** by somebody who belongs to another approved account, so nobody
  locks themselves out. Memberships go and the account's rules are muted at once; the rest stays for
  the day it is approved again.
- **Every member sees everything** and may do the same things. There are no roles.

`github.approved_installations` is one row, so one lock covers every decision about it. Without the
row nobody has decided yet: everything connected counts, and the next sync writes it down.

When nobody belongs to an approved account any more, the way back in is the database. Look the id up
in `installation_request`, run
`update setting set value = value || '<id>'::jsonb where key = 'github.approved_installations'` and
open the console. Deleting the row does not help: the next sync writes the same list again.

## Decisions about issues

An issue is `unresolved`, `resolved` (now, or in the next release) or `archived` (forever, until a
time, or until so many more events or people). Studio decides. Ingest has to act on it, and cannot
ask studio about every event, so whiskers keeps a copy on `issue`:

```mermaid
sequenceDiagram
  participant C as Console
  participant S as Studio
  participant W as Whiskers
  C->>S: POST /api/triage/issues/lifecycle
  S->>W: POST /internal/issues/lifecycle (up to 100 ids of one project)
  W-->>S: the ids that belong to it
  S->>S: triage_state, triage_activity
  Note over W: an event of a resolved issue, or an archive that ran out
  W->>S: POST /api/internal/issues/transition
  S->>S: open again, timeline, matching alerts
```

- **Only that project's ids count**, on both sides.
- **When the worker does not answer**, studio keeps the decision with `mirrored_at` null, says
  `mirrored: false`, and sends it again every half minute. Until then the lists show the issue as it
  was.
- **Resolved in the next release** remembers the issue's latest release. An event brings the issue
  back only when its release is another one *and* first reached the project after the decision. An
  issue whose events name no release is resolved now, and the console says so.
- **An undo sends what was held before** (when it was resolved, the release, the totals), and the
  worker puts that back instead of deciding again.
- **The way back is told until studio answers**, for two minutes. The entry carries the id of the
  event behind it, so a repeat changes nothing and a late one leaves a newer decision alone. The
  timeline and the alerts of a regression are one transaction.

## Alerts

Studio keeps the rules and the secrets, the worker evaluates.

**Every minute** the worker reads the rules and looks at what is new since `last_evaluated_at`:
issues, finished reviews, and event counts for the rates. It posts one `fire` per subject and then
`evaluated`. A pass sends 20 per rule at most and the next goes on from there, never more than 15
minutes back: of more than about 300 errors at once the rest shows in the console only. Regressions
do not wait for the loop: they fire with the transition above.

- `new_issue` means the first event that passes the rule's filters, so a bug known in staging still
  alerts the day production sees it. It and `issue_frequency` look at unresolved issues;
  `error_rate` counts every event of the project.
- `needs_human` and `mergeable` fire on the review that brought an open pull request there, and
  `review_failed` and `blocking_review` once per push. A decision can move a finished verdict, so
  the recompute asks too (`alertOnRevisedReview`).

**Studio throttles, records, answers, and then delivers.** A new issue and a review are news once,
everything else once per subject and interval. Each destination gets three attempts, on a 429, a
5xx, a timeout of eight seconds or a broken connection: the second after 3 to 6 seconds, the third
after 30 to 60 more. A `Retry-After` that asks for longer is kept to, up to a minute; one beyond
that ends the attempts. What a restart cuts off, one of the processes running then picks up within a
few minutes. A firing that reached nobody still counts for the interval, and
`POST /api/alerts/firings/:id/resend` sends it to whoever the rule tells today and has not got it.

**What is sent** is the error's own words, cut to 200 and 2,000 characters, escaped for Slack and
Discord and unable to mention anyone. An address has to resolve to a public one, is connected to as
it was checked, and a redirect is not followed.

**Which projects a rule means.** Without a project filter, those its account owns: `owner` in the
project's linked repository is the account's login. A project without a repository belongs to nobody
and counts for every account. Reviews follow the account; a project filter narrows them to those
projects' repositories.

**Default rules.** A new project gets "new or regressed issue in production, to every destination,
once per issue in 30 minutes" on the account that owns it, or on every account when it has no
repository. Linked to another repository, the rule moves to the new owner with its history. An
account that comes in later gets the rules of the projects that were there before. A rule somebody
deleted stays deleted.

**Waiting.** A rule on an account without a destination is `waiting`, whoever wrote it, and the
first destination arms it. `/api/alerts` answers it as `muted` with `isWaiting`, for a console from
before the state.

**The preview** in the editor runs the same conditions and the same throttle over the last seven
days.

## The life of a review

The `review` table is the queue. A webhook is answered once its push is in it, any worker may start
what waits there, and a push survives the process that heard of it. Only the newest commit of an
open pull request gets in, and only once, unless somebody asks again.

```mermaid
stateDiagram-v2
  state "superseded (interrupted)" as interrupted
  [*] --> pending: push, new base, Re-run, mention, console, MCP
  pending --> running: oldest first
  pending --> superseded: newer push, closed
  running --> completed: a verdict
  running --> failed: a permanent error, or the third transient one
  running --> superseded: newer push, new base, closed, paused
  running --> interrupted: worker gone before the round was stored
  interrupted --> pending: queued again, twice per push
```

- *Admission.* One running review per pull request, and across every container as many as
  `instance.limits` allows (three when nobody said), asked at each start. Both are counted in the
  table under one advisory lock, which also orders everything else that changes a push, its review
  and its pull request.
- *The newest head wins.* A waiting review is dropped at once. A running one looks at its checkpoints
  whether it still has a point (before the model is asked, before each retry, before anything is
  posted), and asks GitHub, whose word can be ahead of its webhooks. A review dropped or stopped this
  way posts nothing, and whatever ends `superseded` is no round and no base for a delta.
- *Heartbeat.* A process touches the rows it runs every 30 seconds, and all that wait. A running row
  quiet for three minutes has lost its worker; age alone says nothing, since a review may wait out a
  usage limit. One container claims it (`update … returning`). A round that was stored it tells; else
  it closes the row and queues the push again. The third loss on one push is a failure: the push may
  be what stops the worker. `SIGTERM` starts nothing new, notes what each review has spent and dates
  the heartbeats back, so the next container takes over within half a minute. Only what is on its way
  to GitHub gets up to 20 seconds to finish: a verdict, the end of a dropped push's check, a decision
  being counted and an answer somebody waits for. Who waits for one that is not done by then is told so
  where they asked. A mention or a resolved thread that comes meanwhile is refused, so GitHub is asked
  for it again, and so is a decision from the console or a coding agent's reply, which are sent again; a
  push is taken and waits in the table.
- *Paid for once, told once.* A round is stored, findings and all, before anybody hears of it: neither
  GitHub refusing the review nor a worker that stops has it paid for again. Every posted review ends
  with its row's id in a hidden mark (`<!-- whiskers-review … -->`), and where nobody knows whether
  GitHub has it (a worker took over, an answer got lost) that mark is looked for first, with one
  request. So the review is posted once, and only what is missing after it is caught up on: the check,
  the conversations it settles, the lessons, the brief. A stored round is handed on once: a push that
  stops the next worker too is read again. What GitHub was told by then counts: a conversation the bot
  closed stays settled unless the blocker is found again, and a verdict is posted only where GitHub
  shows another one.
- *The check.* `queued` with the row, `in_progress` with the start, then `success` or `failure` with a
  verdict, `action_required` after a failure, `cancelled` for a push that was not reviewed. It is
  finished before the row is closed, so whoever takes over a half-closed review finds it. GitHub goes by
  the newest run: every review that is asked for opens one, and the last one of a commit finishes all
  that are open, whichever container opened them. So a commit that is to be read again, against a new
  base branch, keeps its check open until then. A result GitHub does not take is offered again.
  `neutral` is never used for a failure: GitHub counts it as passed.
- *One commit, several pull requests.* A branch can be offered to `main` and to `release`, and GitHub
  keeps one check for both. Each run carries the number of its pull request (`external_id`), and a
  review finishes only its own. The rule (`review/check-run/finish.ts`): the check shows the last word
  on one of the open pull requests with that head, and is green only while all of them may be merged.
  GitHub's documentation calls the run that ended last the latest, and its lists go by the one made
  last, so the rule holds for both. Before a verdict that clears one of them goes out, the last word on
  another that has a blocker or was not read is said again: made last, with an end a second later. When
  a pull request closes or gets another push, those it leaves on the commit are weighed again.
- *Failure.* One comment per push. *Re-run* on the check (`check_run` or `check_suite`
  `rerequested`) and `@code-whiskers review` read the whole diff again.
- *Pull request state.* Every `pull_request` webhook updates the row, whatever its action. A new base
  branch is a new diff and has it read whole, whichever webhook or answer names it first: the one
  that is about it (`edited`) may come after a push, or never. The branch and the review it asks for
  are stored in one transaction, so a push heard of in the same moment finds both. A review keeps the
  branch it was about (`base_ref`), and its verdict stands for no other: not for the status, the
  contract or the brief once we know of the new one, and not for a merge from the moment GitHub names
  it. In a paused repository the reading it asks for ends unread, and the old verdict with it.
- *The last word on a commit is its newest review.* While a second reading waits or runs, and also
  when it broke or was dropped, the verdict before it clears no merge (`isCurrentHead` is false) and
  a reopened pull request is reviewed again. A whole read that was asked for stays owed until a
  review finishes: if a push comes first, its review reads everything instead of only what changed,
  and no other commit has a verdict meanwhile. One that was reviewed before, or whose review still
  waits or runs, is reviewed anew when it is pushed again.
  A push back to a commit reviewed before is reviewed again as well once another one was reviewed in
  between: decisions made since are kept with the newest round alone.

**`finding`** — `id`, `review_id` (FK, same DB), `file`, `line`, `severity`, `category`,
`title`, `body`, `suggestion`, `fingerprint` (`wf_` + 6 hex, stable across rounds), `done_when`,
`evidence` (the lines it quotes, whole, with any token in them masked), `since_round`, `thread_url`
(the inline comment on GitHub), `recheck` (whiskers 0020, for a blocker of an earlier round: `open`
or `unchecked`, else null) with `recheck_reason` (what is still missing, or why nobody could tell),
`created_at`. A review's findings are every finding open at its head: fresh, repeated, and blockers
of earlier rounds that nothing settled, whether or not the delta shows them.
`GET /v1/hotspots` counts what was raised in the last 90 days per directory (three levels deep), each
finding once per pull request and whether or not it was fixed since, with the `owners` CODEOWNERS
names. GitHub is asked for those in the background, never inside the request: `isOwnerKnown` is false
until it has answered, and open consoles are told when it has.
`GET /v1/hotspots/findings?repository=owner/name&directory=` lists what one of those rows counted, by
pull request.

**The fix loop.** A coding agent pushes, whiskers reviews, the agent reads the verdict and pushes
again until the PR is `mergeable`; a person merges, or the agent where the repository lets it. The
bot never pushes; the PR's threads stay the record.

- *Finding ids.* A new finding's id hashes `owner/repo#pr`, file and title. The inline comment
  carries it in a hidden `<!-- whiskers-finding wf_… round=N -->` marker, so the next round reads
  it back from the thread; a finding settle matches to a thread (or, without one, to a row of the
  last review) inherits its id and `since_round`. Two findings never share an id in one round.
- *Verdict.* Over every open finding: any `critical` → `blocked`; any `high` → `needs_changes`; a
  review that skipped sections → `needs_changes`, or `needs_human` when all it missed was too long
  to read, which no push has to fix; else `mergeable`. A team rule marked `blocker` makes its
  violation `high` (the rule a finding came from is not tracked yet), so it asks for changes rather
  than blocking. A repeat the model now rates lower keeps the severity of its open blocking thread.
  `needs_human` replaces any non-mergeable verdict at round 5, or when two pushes in a row leave
  the same blockers (every open one raised by round N-2, and looked at again in both rounds since: a
  check that could not be made is no stall). Ending at `mergeable` or
  `needs_human` posts the merge brief comment (`GET /v1/reviews/pr/:owner/:repo/:number/brief`);
  once there, every round, docs-only pass and recompute edits it, whatever the verdict. When its
  commit was to be reviewed again and that failed, it says so instead of the verdict (`isReplaced`).
  A fixed high/critical blocker becomes a `lesson` note. `GET /internal/loop/readiness?pr=` adds CI on the
  current head, its check runs and its commit statuses (`ci`: `green`, `pending`, `failing`, `none`,
  or `unknown` when GitHub calls the commit `unstable` over a status the App may not read;
  `canReadStatuses` says whether it may), what the review could not read (`incomplete`), and whether
  the pull request is open, a draft, closed or merged (`pullState`); studio's `merge_readiness`
  combines it with `repository.is_agent_merge_allowed`.
  `mergeable` is exactly when the GitHub review approves; a review that did not read everything
  posts a comment and withdraws the bot's approval of an earlier push.
- *Coverage.* `planChunks` cuts a file longer than the provider's chunk on its hunks, and inside a
  hunk when it has to, repeating the file header: 8 parts a file at most. Unread are the parts past
  that, a line longer than a chunk, a file GitHub reports changed lines for but sends no patch, the
  files past the 3,000 it lists, and a section no attempt got an answer for. Binaries, renames and
  long deleted files are not. After a partial review the next push reads the whole pull request
  again, unless every file it missed is still too long: then it reads its delta and those files stay
  unread.
- *Delta.* GitHub's compare of the last reviewed sha to the head also holds what a merge from the
  base branch brought in, so `narrowDelta` keeps the hunks that change a line the PR's own diff
  shows. Nothing left means nothing is read and no round: the review is stored as an empty delta with
  the number of the round it leaves standing, and that round's open suggestions whose line is still
  there. Open blockers are checked all the same, since a merge can bring the fix in; the same goes for
  a push that changes only docs.
- *Checked again.* Once the change is read, every blocker of an earlier round that nobody answered
  gets a ruling (`review/recheck`), in a delta and in a whole read, raised again or not: does what its
  `done_when` asks for hold in the code now? One question covers all of them: each claim with what was
  said on it since, the code at the head around its place and around the places those words name, and
  what changed since the first of them was raised, in whichever file (after a force-push, since a
  later round that raised one, else the whole pull request). The Claude checker answers in the
  review's own checkout; else the review model does, in one structured call. Without an open blocker
  nobody is asked. 12 a round at most: those a coding agent waits for, then those left `unchecked`
  before, then the most severe, then the oldest. `fixed`, and `withdrawn` for a problem that was never
  there, count only with a quoted line of code that is in the file at the head; a comment is no such
  line. All else leaves the blocker open: `open` with what is still missing, `unchecked` with why
  nobody could tell (the call failed, the proof is not in the code, past the 12). A pull request that
  no longer changes the file lets go of its blockers without a model, unless GitHub cut the list of
  files. One a person opened again stands on their word while the code is the same, and later needs a
  line written since a review could last tell about it: a check that was wrong once repeats itself on
  the same code. After a force-push nobody can tell which lines are new, and a person settles it. A
  second look at one commit asks only about what was `unchecked`, and what a coding agent has answered
  since. All that comes from the pull request is fenced as data in the prompt.
- *Let go.* The bot resolves the thread (GraphQL `resolveReviewThread`, which takes the App's contents
  write permission) and then says why: `Fixed in <sha7>.` or `Withdrawn.`, the reason, and a link to
  the line that shows it. Where GitHub refuses to resolve, it says that instead, with a hidden mark, so
  that the open thread does not pass for one somebody opened again, and the finding stays let go of by
  the ids its round stored. A thread closed that way settles nothing, nor does one the bot closed with
  no word from anybody on why: raised again, the finding is fresh and keeps its id.
- *Answers.* `isInsider` is the one rule for who settles a finding or commands the bot, shared by
  threads, reactions and mentions: GitHub's `OWNER`, `MEMBER` or `COLLABORATOR` association, else
  write permission (GitHub names no association for whoever reacted or resolved, and hides private
  members), never a bot. A mention's author and thread are looked up before the webhook is answered,
  so a GitHub that says nothing makes it a failed delivery, which is asked for again; a refusal is
  logged. An insider's reply, 👎 or resolved thread is an answer; a mention that asks
  for a fix, a review or an explanation is not. Everybody else's words reach the next review as
  remarks that settle nothing. A thread with the bot's closing word on it that is open was opened
  again: what was said before no longer settles it, and a plain reply since then is the reason. A
  console dismissal is an answer too: by `file:title`, under any title the finding has had on the
  PR, else to whatever is worded like it. Decisions are read when a review starts and again when the
  model is done.
- *Disputed.* A coding agent's `disagree` has the finding checked against the code right away
  (`agent-replies`, `review/ruling`): by the Claude checker in a checkout of its own where a checker
  model is set, else by the mention model over the finding's file, the places the objection names
  and what the PR changes there. A withdrawal counts only with a quoted line that is in the code at
  the head; then the thread is resolved, and a recompute corrects the verdict and names the finding
  in `withdrawn_since_last_round`, unless a review under way by then does. Anything else leaves the
  finding open. The answer on the thread carries a hidden `<!-- whiskers-ruling … round=N -->` mark,
  which is how one ruling per finding and round is kept; a check that failed may be asked for once
  more. An objection to a blocker while a review waits or runs gets no check of its own: that
  review's ruling is the answer. `fixed` always gets the review's: on the thread when the blocker is
  still open, else as the closing word. A withdrawn finding leaves no don't-flag note. An objection
  to one whose conversation somebody opened again gets no check: a person settles it, or a line that a
  later push writes. The spend is logged, not stored.
- *Recompute.* A decision made later counts without a push or a model (`review/recompute`). It is
  asked for by `ignore`, a 👎, a finding's thread resolved or opened again (the
  `pull_request_review_thread` webhook; until the App sends one, the reaction scan looks for it, and
  compares who closed each conversation with what was counted last as well as with its last look: a
  merge may have been asked for in between, and what an outsider closed counts once a maintainer
  closes it again) and by studio after a finding is dismissed or brought back in the console: `POST
  /internal/reviews/recompute` `{ repo, file?, title? }`, in the background, never holding up the
  click. After every start of the worker the scan asks once for each open PR it watches (those
  reviewed in the last 30 days): for what it was told while it was away, and for a check GitHub did
  not take from the worker before it. A recompute weighs the last completed round again and corrects
  the check, the bot's own review, the stored findings and verdicts, the threads of console
  dismissals and the merge brief. While a review of the PR waits or runs it waits for that, and
  counts as soon as that ends: an agent merges on a verdict within seconds. It does nothing once the
  PR closed, the head moved, or the commit was to be read again and that review ended without a
  verdict: the next review counts the decision. Where none comes, as the commit already has its
  verdict (the PR was reopened, or a push taken back), that verdict is weighed again. So it is before
  `merge_pr` merges: the worker may not have heard of a decision yet, or still be telling GitHub. A
  docs-only pass does so without a model: it weighs the last round the same way before it says
  anything, and has the push read when GitHub or studio does not tell what was decided. A finding
  answered on GitHub leaves the review; one dismissed in the console keeps its row, to be brought
  back there, and is left out of the contract, the check and the brief. `ignore` and a 👎 are recorded
  in the console first, and a scan records every 👎 of a PR before it asks for one recompute: one the
  console has not heard of is an answer like any other, and its finding leaves the review. Where
  something else is decided, or a docs-only push passes, before the scan or the webhook comes, the
  finding is put back once the console has it.
- *Status.* `GET /internal/loop/status?pr=owner/repo#n&sha=` says where the newest push stands:
  `queued`, `running`, `completed`, `failed` (with `error`), `none` (nothing started yet), `paused`
  (the repository is, so nothing will), `closed`, or `superseded` when a newer push took over and
  nobody has named it yet. A review dropped because the repository was paused reads as `paused` and,
  once it is resumed, as `failed`; one that lost its worker stays `running` until it is `queued`
  again. Beside it stands what the last finished review said (`reviewedHead`, `verdict`, `round`,
  open counts, `incomplete`): the word on `head` only while the state is `completed`. GitHub's
  webhooks name the newest push (`pull_request.synced_at`); GitHub is asked when they have not, or
  when the optional `sha` or a review that began since is of a commit they did not mention: four
  seconds at most, and its answer serves for 15 s or until a newer review begins. If it does not
  answer about that `sha`, `head` is null. Names match in any case. `POST /internal/loop/review`
  starts another review: after a failed one, or after a finished one that got no answer for a
  section (all of the pull request is read again) or for an open blocker (only that is asked about,
  with nothing read). Never after `needs_human`, and three times a push at most. It also starts the
  review of a new base branch that never began.
- *Contract.* The check run's title leads with the verdict and round, then what was not read, and is
  `failure` unless `mergeable`; its summary says what each blocker that was checked again still
  lacks, and `output.text` holds the contract as fenced JSON. GitHub refuses a check over 65,535
  characters, so a longer contract leaves out its suggestions there, then its lightest blockers, and
  says how many. A review that would be too long leaves out the lightest of the findings that are not
  on a changed line, the only ones it has in its own text.
  `GET /v1/reviews/pr/:owner/:repo/:number` returns the same for the latest completed review (404
  when there is none), with `?sha=` for the one of that commit where it has one: `{ pr, head, round,
  verdict, blockers[], suggestions[], fixed_since_last_round[], withdrawn_since_last_round[],
  is_replaced }`, each finding `{ id, since_round, file, line, severity, title, done_when, evidence,
  thread }`, and on a blocker that was checked again `still_missing` or `not_checked`. A review that
  did not read everything adds `incomplete: { skipped, total, reason, files }`, its counts in
  sections; `files` names fifty at most, and `more_files` counts the others. `reason` is `no_answer`,
  which another review can cure, or `too_long`, which is for a person. `is_replaced`: a later review
  took its place or was meant to, so nothing is merged on it.
  A blocker brought back in the console is listed at once, and neither this nor the brief says
  `mergeable` beside one, even before the recompute is done. Schema: `ReviewContractSchema` in
  `whiskers-domain`; builder: `getPullRequestContract`.

**Review providers.** The reviewer settings (studio `setting` rows `reviewer.settings` and
`reviewer.credential.*`, keys AES-GCM encrypted with `ENCRYPTION_KEY`) select one implementation of
`ReviewProvider`; whiskers reads them decrypted from `/api/internal/reviewer` (60 s cache), lays
them over its env (`applyStudioReviewer`; env is the fallback, switching provider drops the env's
models) and rebuilds the provider only when the fingerprint changes
(`packages/whiskers/service/src/review/providers`): `openrouter`, `ai-gateway` and `openai` share
one single-shot path (one `generateObject` per chunk; only the model factory differs); `claude`
runs the Claude Agent SDK over a read-only checkout. A provider opens one session per review
(a checkout for an agent, nothing for a single-shot one) and answers per chunk; grounding,
settling and the verdict are common. A `ReviewProviderError` is the provider's, not the chunk's: a
transient one (rate limit, overload, or no key in the env while studio does not answer) goes to the
review-level retry, honouring a reset within 15 minutes; a permanent one (dead token, unknown model)
fails the review with its message. `model` records the provider's model. OpenRouter, the AI Gateway
and `claude` name what a call cost, OpenAI does not; the sum is kept with the review whatever became
of it. The agent plumbing (`providers/agent`: checkout, env from names, path guard, JSON schema) is
harness-agnostic, so another agent SDK plugs in beside `claude`. The harness runs in the worker
process: the bot is read-only, so its boundary is the tool layer — `Read`/`Grep`/`Glob` behind the
path guard, no network tool, no setting sources — plus an env that never holds the worker's own
secrets. `GET /internal/reviewer` says who reviews, who checks (`checker`) and who answers mentions
(`mention`, a provider of its own), which `keys` the worker holds and every problem among them;
`POST /internal/reviewer/test` asks each for one tiny answer (`checks`, one per role). `github` in
the same answer is what keeps GitHub away, each as what to do about it and by the variable's name:
`app` (id or key not set, a key that is none, or both turned down by GitHub) and `webhooks` (secret
not set, or GitHub's list of deliveries says this worker answered the newest with 401).
`GET /internal/github/access` refuses with the same words, and `POST /api/orgs/sync` hands them on as
a 424.

### Errors

**`issue`** — `id`, `project_id`, `fingerprint`, `title`, `level`, `culprit`, `event_count`,
`user_count`, `first_seen`, `last_seen`, `first_release`, `last_release`. Unique on
`(project_id, fingerprint)`. The fingerprint is the SDK's (`{{ default }}` in it stands for the key
the event has anyway), else type, value and top in-app frame, else the message. What changes from one
occurrence to the next — ids, numbers, dates, a query's values, text quoted next to a frame, a
bundle's content hash — is taken out first; a key with none of those stays as it is, and an issue
opened under its old key keeps its events. Keys over 2,000 bytes are cut and hashed.
`first_release` is stored because retention deletes the event it came with first. The lifecycle columns — `status` (`unresolved` \| `resolved` \|
`archived`), `resolved_in_release`, `resolved_at`, `archived_until`, `archive_until_events`,
`archive_until_users` (target totals), `regressed_at`, `unarchived_at` — are a **mirror** of studio's
`triage_state`, never decided here except by a recurrence. `regressed_at` is the last time a resolve
did not hold, `unarchived_at` the last time an archive ran out; resolving or archiving again keeps
both, so past regressions still count and an undo brings the mark back. Badges (`new`, `regressed`,
`spiking`) and `isReturned` are derived per read, never stored. `isReturned` stands apart because a
console tab from before it refuses a list with a badge it does not know. `GET
/v1/issues?attention=true` asks the whole table for the open issues that carry one of the four, which
is what the console's inbox holds. The event the console sends to test a DSN opens an issue like any
other, but earns no badge and counts nowhere below: it proves a connection, it is no problem to
solve.

`GET /v1/overview?range=24h|7d|30d&projectId=…&repository=…&owner=…` buckets events
(`received_at`), new issues (`first_seen`), `regressions` (what came back, by the later of
`regressed_at` and `unarchived_at`) and reviews (when they finished, failed apart; one a newer push
overtook never did) over the range — hourly, six-hourly or daily, aligned to the step — plus the
unresolved count now. `projectId` scopes the error side, `repository` the reviews, or `owner` for a
whole organization's; a project scope without either counts no reviews. Nothing is stored for it: it
is a handful of grouped scans. `projectId` takes up to 200 ids on every read; more are refused with
a 422 rather than answered for some of them.

**`event`** — `id`, `issue_id`, `project_id`, `event_id`, `level`, `message`, `environment`,
`release`, `user_key` (sha256 of the SDK's user id, else
email, else IP; counting people needs no more), `payload` jsonb, `received_at`. The payload is
everything the SDK sent, the user included, until the event expires; only characters Postgres refuses
(NUL, half a surrogate pair) and anything nested more than 100 levels deep are dropped from it.
Unique on `(project_id, event_id)` so SDK retries are stored once.

**`release`** — `id`, `project_id`, `version` (unique per project), `repository` and
`commit_sha` (null falls back to the project's repository and to a sha-like version),
`first_seen`, `last_seen`, `created_at`, `commits_synced_at`. Created at ingest on an event's first
sight of a release (one upsert a minute per release, off the event path) or by a deploy; 0008
backfilled it from events. What a release brought (events, new issues, environments) is read off
`event` and `issue`, never stored.

**`deploy`** — `id`, `release_id` (FK, cascade), `environment`, `deployed_at`, `url`, `name`.
Written by `POST /api/:projectId/deploys` with a project client key; the newest per environment is
what runs there.

**`release_commit`** — `(release_id, sha)` PK, `message`, `author_name`, `author_login`,
`author_avatar`, `committed_at`, `pr_number`, `files` jsonb. The range since the previous
release's sha, read through the GitHub App (newest 50, files per commit); a review verdict is joined
per read from `review`. Suspect commits are commits of an issue's first release whose files match
its in-app frames; a compiled one (`dist/cart.js`) goes by the source it came from.

`GET /v1/releases` takes `projectId`, `q` (part of a version or its commit), `environment` (several
separated by commas), `open=true` (something it brought, or brought back, is unresolved), `cursor` and
`limit`. With a limit it answers a page, `{ releases, nextCursor, total, environments }`; without one,
the newest 100 as a plain array. What an environment runs now is read over the whole scope, never over
the page. `GET /v1/releases/detail` answers the first page of each list and its total;
`/v1/releases/issues?list=new|regressed|resolved` and `/v1/releases/deploys` page the rest.

### Telemetry

**`log_line`** — `ts`, `project_id`, `level`, `service`, `message`, `trace_id`, `environment`,
`version`, `owner`, `attributes` jsonb.

**`span`** — `trace_id`, `span_id`, `parent_span_id`, `project_id`,
`service`, `name`, `duration_ms`, `status`, `ts` (microseconds, which order the spans of a short
trace), `environment`, `version`, `owner`, `attributes` jsonb, `events` jsonb (OTLP
span events, capped at 32; the status message lands in `otel.status_description`).

There is no `service` table: a service is whatever name its rows carry. Its version, environment and
owner are columns on each row because the console filters and groups by them (ten times faster than
reading them out of `attributes`), and its owner's repository is the one linked to the project.

**`usage_day`** — `(day, kind, project_id)` PK, `kind` (`event` \| `log` \| `span` \| `review`),
`count`, `updated_at`. Rows stored per UTC day, so an operator can hold volume against retention and
disk after the rows themselves are gone. A review counts on the day it ended, a push nobody read
never does. An hourly pass counts yesterday and today, further back after the worker was down, and
everything still stored the first time. Retention never deletes it and a count never shrinks. A
counted day has a row even at zero; a day without one is unknown. Read by `GET /v1/usage?days=30`,
one entry per day.

**Decision: the worker keeps its own usage.** The first plan pushed it into studio, to survive a
wedged worker. But machines produce it at volume, which is whiskers' side of the one rule, and a
copy that stops moving would read as a quiet day instead of a broken worker.

### Work

No `job` table and no broker. Reviews wait in `review`; the rest are loops in the worker process,
each safe to run in two containers at once:

| Loop | Every | Does |
| --- | --- | --- |
| Heartbeat | 30 s | Touches the reviews this process runs, and all that wait |
| Sweep | 30 s, and at boot | Takes over reviews that lost their worker, starts waiting ones, offers GitHub the check results it did not take |
| Pull request state | 5 min | Adds a row for pull requests that only the release before migration 0013 reviewed. Asks GitHub about 25 at most: those whose state is a guess, and open ones that were silent for a day. Corrects rows; never starts a review |
| Left-open checks | 5 min | Finishes the checks of pushes another worker dropped in the last quarter of an hour without telling GitHub, as one that stops may. Asks once for each |
| Lost webhooks | 2 min | Reads the App's delivery log (GitHub keeps three days) and asks again for events that never arrived, after 1, 2, 4… minutes. The only way a push nobody heard of gets reviewed |
| Alerts | 1 min | Evaluates the rules studio keeps |
| Reactions | 1 min | Reads 👎 🚀 😕 on the reviewer's comments, and until GitHub sends their events which conversations were resolved, on pull requests reviewed in the last 30 days that did not close more than a day ago. One takes its turn every 15 min only once its last review is three days old, once it is closed, and while it has no finding or GitHub refuses to show it |
| Retention | 1 h | Deletes telemetry past its days |

**GitHub's hour.** An installation may ask GitHub 5,000 things an hour, GraphQL counted apart, and
Octokit does not fail after the last one: it sleeps until the hour is over. So what only looks around
asks for little. The reaction scan lists comments with the `ETag` of the last answer, and GitHub does
not count one that says nothing changed; whether conversations were resolved is one GraphQL question
for up to 50 pull requests, and none once the App is sent `pull_request_review_thread`. With less than
a fifth of its hour left, an account's scans wait for the next one: the rest is for reviews and for
people who asked for something. Accounts are scanned side by side, so one that waits holds up no other.

**A client that went stale.** Which installation holds a repository is remembered for an hour. When
GitHub refuses its token (401), or knows nothing of the repository and that was not checked within the
last minute (404), the worker asks again and repeats the request once: the App removed and installed
again, or a repository moved to another account, needs no restart. It also asks again when studio says
that the remembered installation is not approved.

## Telemetry at volume, on Postgres

The design's own numbers: **1.2M events/day** and **18.4M log lines/day**. At ~200 bytes
a row that is ~3.7 GB/day of raw logs. Postgres handles this — but only if the hot path
never scans raw data and the indexes stay small.

Self-hosting makes this a hard constraint rather than a cost optimisation: the operator
installing this has one box and one Postgres, and every extra service is a reason not to
install. Everything below stays inside the database they already run.

**Four rules, all vanilla Postgres.** The second and the seven days of the fourth are in place; the
partitions and the rollup are the next step when volume asks for them:

1. **Daily partitions** on `log_line`, `span` and `event`. Retention is
   `DROP PARTITION`, not `DELETE` — no vacuum storm, no bloat.
2. **BRIN, not btree, on the timestamp.** A BRIN index over a naturally time-ordered
   column is kilobytes where a btree is ~10% of table size. This is the single biggest
   memory win available.
3. **Dashboards read rollups, never raw.** A `log_rollup_1m` keyed by
   `(project_id, service, level, minute)` answers every chart in the console. Raw is
   only touched when a human opens a specific trace or searches a window.
4. **Short raw retention, long rollup retention.** 7 days raw, 90 days rolled up. Raw
   footprint stays ~26 GB; rollups are megabytes.

**Every query is planned with its own values** (`plan_cache_mode=force_custom_plan`, sent by
`whiskers-repository` when it connects). Postgres otherwise settles on one plan after five runs of a
statement, without looking at the time window: over 3M spans, a week of traces took 600 ms instead
of 13, and their figures for one service never came back. The same hello sets the session to UTC:
timestamps carry no zone, and `now()` on a server set to another one stamps rows hours off. A
connection pooler in between has to let both parameters through.

**If that stops being enough**, the ladder — cheapest first, ClickHouse last:

| Step | What | Cost |
| --- | --- | --- |
| 1 | **TimescaleDB** — hypertables, native compression, continuous aggregates | still Postgres, no new service; 10–20× compression |
| 2 | **Parquet on object storage + DuckDB** for cold reads | embedded, ~100 MB RSS, no cluster |
| 3 | **Quickwit** — object-storage-native log search | one binary, far lighter than a CH cluster |
| 4 | ClickHouse | only if 1–3 genuinely fail |

Timescale is the natural first move because nothing above the driver changes.

## Feature → home

| Console surface | studio | whiskers |
| --- | --- | --- |
| Triage inbox / assigned / snoozed | `triage_state` | `review` `issue` `log_line` |
| Pull requests | `repository` | `pull_request` `review` `finding` |
| Repositories | `repository` `organization` | review counts |
| Codebase map | `repository` ownership | `finding` `span` risk |
| Memory | `memory_note` `memory_activity` | reads per review |
| Issues / Regressions | `triage_state` | `issue` `event` |
| Releases | — | `release` `deploy` `release_commit` |
| Alerts | `alert_rule` `alert_firing` `integration` | evaluated over `event` `issue` `review` |
| Live logs / Traces / Services | `saved_query` | `log_line` `span` |
| Saved queries | `saved_query` | — |
| Members | `user` `organization_member` | — |
| GitHub | `organization` `installation_request` `setting` | — |
| Integrations | `organization` `repository` `integration` `api_key` | `project` and the last day of `log_line` `span` |
| API keys | `api_key` | — |
| Instance | `setting` | `usage_day`, live counts |

## Migration path from today

0. ~~Drop the billing and quota surfaces from the console.~~ Done: `Billing` deleted,
   `Usage & quota` is now `Instance`. The numbers on it are disk, retention, ingest rate and
   queue depth, from `GET /v1/instance` and `GET /v1/usage`.
1. `project` moves studio-ward; whiskers keeps a cached copy for ingest. Not done.
2. ~~`issue.status` drops in favour of `triage_state`.~~ Superseded: `triage_state` decides,
   and `issue.status` became its mirror (whiskers 0006, studio 0011) so ingest can reopen.
3. ~~Whiskers gains `installation_id` and `repository_id` on `review`.~~ Done (whiskers 0013), beside
   the `pull_request` table; reviews from before get theirs by name with the next word from GitHub.
4. ~~Studio gains the GitHub, rules, access and triage tables.~~ Done (migrations 0003–0010):
   `organization`, `organization_member`, `repository`, `triage_state`, `triage_comment`,
   `review_rule`, `api_key`, `integration`, `alert_rule`, `saved_query`. No commercial tables —
   this is a self-hosted tool.
5. ~~`/api/internal/*` appears on studio.~~ Done: `GET /api/internal/suppressions?scope=`
   returns the findings a human dismissed, resolved or snoozed; whiskers reads it afresh for every
   review and feeds it into the preamble. An unreachable studio degrades to "nothing
   suppressed" rather than failing the review. A thousand at a time, newest first:
   `x-suppressions-next` names the `after` of the next page, and whiskers reads on until there is
   none. `POST /api/triage` only
   writes under an `owner/repo` scope the caller is a member of. Since then:
   `/api/internal/memory` (+ `/used`), `/api/internal/repository` (is it watched? asked afresh for
   every push, so a pause and its end count from the next one on),
   `/api/internal/installation` and `/api/internal/installations` (is it approved?, above),
   `/api/internal/alert-rules`, `/api/internal/alert-rules/:id/fire|quiet`,
   `/api/internal/alert-rules/evaluated` and `/api/internal/projects/created` — whiskers
   evaluates alert conditions every minute and studio delivers them (see `alert_rule`).
6. Telemetry landed on Postgres as planned: `log_line` and `span` in whiskers (migration 0002),
   BRIN on time, deleted by age after `TELEMETRY_RETENTION_DAYS` (default 7) by an hourly
   pass. Ingest is OTLP/HTTP JSON at `/otlp/v1/logs|traces`, authenticated by the project's
   public key: at most 5 MiB sent, 20 MiB and a million objects and lists unpacked (413 past that),
   and 10,000 records per request; the records past those come back as OTLP's `partialSuccess`, like
   any that cannot be read. A row whose own time is over an hour ahead takes
   the time it came in: from the future it would lead every list and outlive retention. A value is
   cut where it nests more than 100 deep, in an error event as well: Postgres stores one nested by
   the thousands, then fails every query that opens it. A span that claims more than 30 days keeps
   no duration and one whose id is over 200 characters is refused, because Postgres cannot add up
   the first or index the second. A list sends its rows whole, so a row has a size: 8,000 characters
   of message, 1,000 of span name and 64,000 of attributes (as many again of a span's events); what
   goes past that is cut and ends in `…`. An export is stored in one transaction, so one that failed
   can be sent again; while the worker or its database is away the answer is a 503, because an
   exporter drops a batch that got a 500. Of the resource, `service.name` becomes the service and version,
   environment and owner are copied onto each row, as a column and in its `attributes`
   (`service.version`, `deployment.environment.name`, `service.owner`). No partitioning yet, and no
   rollup behind these reads; that is the next step if volume asks for it.
   Reads live in `routes/telemetry.ts`: `/v1/logs` (window, levels, text, trace and span id, environment,
   `attrs` key:value; ordered by the line's own time, and because a BRIN index does not order, the
   newest slice of the window is read first and widened until the page is full),
   `/v1/logs/volume` (lines per bucket and level band),
   `/v1/log-patterns` (lines grouped by shape, `sort=recent|frequent`; `issueId` names the issue whose
   message they only repeat), `/v1/traces` (whole traces
   that began in the window; `before=<trace id>` pages on in either order; `errors=true` with a
   service or an environment means something failed there), `/v1/traces/stats` (count, failures,
   p50/p95 of all of them, per bucket and for the window), `/v1/traces/:traceId` (its first 10,000 spans; + `/context` for how
   many it has, its log count and the issues it ran into, each with how often), `/v1/services` (who
   logged or traced in the window, and in which environments), `/v1/services/stats` (requests, errors,
   p50/p95 and log lines per bucket, and the newest version per environment; a request is a server span
   or a trace root; both answer with the 200 busiest, the second with how many there were) and `/v1/telemetry/latest`
   (when the newest line and span are from, over everything stored: null means nothing was ever
   sent, which is the only time the console shows the set-up). All aggregate raw rows
   inside the asked window; they are the queries a rollup would replace.
