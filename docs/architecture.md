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
| Incoming data | [What a project may send](#what-a-project-may-send) · [Errors](#errors) · [Releases](#releases) · [Logs and traces](#logs-and-traces) |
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
  no wall around what the worker keeps: every member sees that of every approved account.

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
without a foreign key, so a row has to read well when what it names is gone. A repository goes by
its name, and after a rename one app knows the new one before the other: so whatever the worker asks
or tells about a repository carries GitHub's id beside it (`repositoryId`), and the id counts.

**What is under a repository's name follows it to a new one**, whether the repository was renamed,
its account was, or it has another account now. The worker keeps GitHub's ids of a linked repository
and its account beside the link. Once an hour it lists the repositories of every approved account,
and one account's right away when a webhook, a sync or a deploy report uses another name. Studio
hears of it first and moves decisions, comments, notes, alerts and saved queries; then the reviews
take the name, and last each link with its releases, so whatever is cut short the next look finds
again. Until then the two apps disagree, for seconds or for half a minute where that account was just
looked at. A link that leads to another account now counts as one that somebody made there. While
GitHub or studio is silent no link moves: the look is repeated until both have answered, and once
where a webhook has a name that GitHub does not list yet. Studio tells a worker that was away what it
missed. A repository given to an account nobody approved keeps its name here, in both apps, until
that account is. So does one the App may not read, which is asked about once a day.

**What only the other may store, each sends there.** Whiskers sends a dismissal made on GitHub, a
note it learned, an alert to deliver, and an installation or a project studio has not met. Studio
sends a decision about a finding, and the review, reply or merge a coding agent asks for. One thing
is stored on both sides: an issue's lifecycle, which studio decides and ingest acts on.

**One token, both ways.** Both apps hold the same `INTERNAL_TOKEN` and present it as
`authorization: Bearer …`; the other side compares it in constant time, and without a token
`/api/internal/*`, `/v1/*` and `/internal/*` stay closed: by their path, before a body is read. On
`/v1/*` studio puts it in place of whatever the browser or script sent, once it knows who they are
and that they may read. `/internal/*` is never forwarded. Webhooks, errors, OTLP and deploys pass
through with their sender's own key, byte for byte, because the worker checks their signature. The
worker's `/health` says in `checks.token` whether the token it was shown is its own, and Settings →
General names two apps that hold different ones. A shared secret rather than a pair of keys, because
one operator sets up both.

**What the worker remembers of studio** is what a webhook may not wait for: approved installations
and the reviewer's settings, for a minute. What a pause has to change at once, and what people
decided and taught, every review asks for afresh.

**Live updates.** Whoever changes something announces its topic, never the data. The worker gathers
topics for a second and posts them to `/api/internal/events`; studio's own go straight to the bus in
its process. `/realtime`, a Nitro WebSocket bound to the session and checked for its `Origin`,
passes them on at once, then at most once a second, and the console asks the matching queries again.
A socket ends with what let it in: at once when that session is signed out, from whichever browser,
or a GitHub sync or a member takes away the last account the person belonged to, and within five
minutes when nobody announced it. While the database is away nobody is sent off (`recheckSockets`).

| Topic | Says that this changed |
| --- | --- |
| `reviews` | A review or a pull request, or a decision about a finding |
| `issues` | An issue, a release or a deploy; or an issue was resolved, archived or reopened; or a project or one of its keys |
| `logs`, `traces` | Lines or spans came in |
| `triage` | Somebody decided, assigned or commented, whatever it was about |
| `repositories` | A switch of a repository: whether and how it is reviewed, or who merges; the App was installed or removed somewhere; a member let an account in or turned it away; or a GitHub sync found another repository, account or member, or the worker another name. `triage`, `memory` and `alerts` go out with the last two: all three are read by account and repository (`SYNC_TOPICS`) |
| `alerts` | A rule, a destination or a firing |
| `memory` | A note |

**A tab outlives a deploy**, so an answer keeps to what its reader knows. The browser parses
strictly, and one unknown word would empty a list. `GET /v1/reviews`, `/v1/reviews/:id/pull-request`
and `/v1/repositories` therefore return the statuses named in `?status=`, and without it `pending`,
`running`, `completed` and `failed`; `/v1/pull-requests` takes them for the review it calls
`latest`. For the same reason a topic from after the first release of `/realtime` goes out in a
message of its own (`LATE_TOPICS`): an older tab drops that one and still hears the others.

**A field that is read is a field that is sent.** `apps/studio/contract` puts the worker's routes
next to the schemas the console and studio read them with, and `check-types` fails when a schema
names what no route sends, or in another form. An alert is held both ways: the rules the worker is
given, and what it says fired. It is types alone, so nothing of the worker gets into studio's build.
A new read gets its line there; a test names the one that is missing.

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
the worker does not answer, studio says 503, which makes GitHub and an exporter send again. That
goes for a worker that takes a request and then says nothing too: studio waits 8 seconds for GitHub,
which hangs up after 10, 30 for any other machine, a minute for a read under `/v1` and just over
three for a write there. After a deploy the worker has the same name and another address: studio
looks it up again every 5 seconds (`BUN_CONFIG_DNS_TIME_TO_LIVE_SECONDS` in its `railpack.json`;
Bun's own 30 are longer than a deploy leaves the old container beside the new one). At most 48
requests of SDKs, exporters and deploy scripts are on their way to the worker at once, so that a
slow worker leaves room for sign-ins and alerts. Behind them waits what fits into 256 MiB, some
8,000 small ones: a flood that is refused is back at once, and takes more of studio than one that
waits. GitHub's webhooks stand in a line of their own (`LINE_LIMITS`), 16 at once and as many behind
them: a burst of events does not hold up a push. Together that is one request for each of the 64
connections that Bun keeps open; with more, it opens and closes one per request until studio has no
port left. Studio's request log has the pages and `/v1`: at the other doors anybody can knock all
day long, and what is turned away there is one line a minute. An address that only takes a `POST`
answers anything else with a 405 and who sends there (`postOnly`): somebody tries it in a browser to
see whether it is right. So does every other address for a method it has no use for.

Under `/v1` a key may only `GET`; a write needs a session. There as under `/api`, a write that a page
of another origin asked for is refused: studio's own are `BASE_URL` and `TRUSTED_ORIGINS`.

A body may have 25 MiB, as much as GitHub's largest webhook; past that studio answers 413 on every
route. Its own routes, sign-in and a deploy report take 1 MiB (`withBodyLimit`), and ingest has
limits of its own ([errors](#errors), [logs and traces](#logs-and-traces)). For the worker studio
holds 1 MiB as well: what is longer is passed on while it arrives, 32 of those at a time and 256 MiB
of them together. Past that the answer is a 503, and a 408 for a body that takes longer than 4
minutes.

The worker's `/v1`, the way studio and scripts read it:

| Under `/v1` | |
| --- | --- |
| `overview`, `instance`, `usage` | What happened in a range; what is stored and whether reviews keep up; rows per day, and what its reviews cost |
| `pull-requests`, `repositories`, `reviews`, `reviews/:id`, `reviews/:id/pull-request` | Reviews and their findings; the last two also have those that were answered on GitHub since (`answered`), and the last says under which titles the console dismissed one (`dismissedAs`) |
| `reviews/pr/:owner/:repo/:number`, `…/brief`, `POST reviews/rerun` | The verdict contract, the merge brief, another review |
| `hotspots`, `hotspots/findings` | Findings per directory |
| `issues`, `issues/environments` (of all, and by project), `issues/:id` with `/events`, `/events/:eventId`, `/latest-event`, `/suspect-commits` | Errors |
| `releases`, `releases/detail`, `releases/issues`, `releases/deploys` | Releases |
| `logs`, `logs/volume`, `log-patterns`, `traces`, `traces/stats`, `traces/:id`, `traces/:id/context`, `services`, `services/stats`, `telemetry/latest` | Logs and traces |
| `projects`, `projects/:id` with `/test-event`, `/keys`, `/keys/:keyId` | Projects and client keys, writes included |

`projectId` takes up to 1,000 ids and 8,000 characters on every read (`MAX_SCOPED_PROJECTS`,
`MAX_SCOPE_LENGTH`), because an address has to fit with its headers into the 16 KB Bun reads. Ids
count up from 1, so a thousand of seven digits still fit. More are refused with a 422 rather than
answered in part. `pull-requests?refs=` asks for up to 100 by name, `owner/name#number` between
commas: which ones are assigned or snoozed only studio knows, and the console finds them this way
however many are open. A text with a NUL in it, or a date outside what Postgres knows, gets a 422
with the reason from either app.

Such an answer names the field in `property`, and `detail` says what is wrong with it, in the words
the console shows.

Between the apps:

| Studio asks the worker | |
| --- | --- |
| `/internal/issues/lifecycle`, `/internal/issues/delete` | Take a decision about issues; delete one with its events |
| `/internal/reviews/recompute` | A finding was dismissed or brought back: weigh the verdict again |
| `/internal/loop/status`, `/review`, `/readiness`, `/reply`, `/merge` | What the MCP tools need |
| `/internal/reviewer`, `/internal/reviewer/test` | Which settings are in force and where from; one tiny question to each model |
| `/internal/github/access` | What a GitHub account can reach through the App |
| `/internal/repositories/renamed` | A sync found something new in these accounts: does a project's repository have another name? |
| `/internal/alerts/preview`, `/internal/alerts/projects` | How often a rule would have fired; the projects default rules are for |

| The worker asks studio, under `/api/internal` | |
| --- | --- |
| `installation`, `installations`, `installations/removed` | May it act on this one; one it has not met; one that is gone |
| `repository` | Is it reviewed, which paths are docs, and which are not reviewed |
| `repositories/renamed` | What GitHub calls these accounts now, and every repository in them |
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
| Codebase map | | `review` `finding`, CODEOWNERS from GitHub |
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

Whose the place in view is, the console asks of its owner and the reader's organizations
(`useMembership`): theirs, somebody else's, or not known yet. Studio shows rules, destinations,
repositories, notes and shared queries to members alone, so only in a place of the reader's own does
an empty answer mean that there are none, and a count stays blank until that is known. Where the
organizations did not load, what studio answered stays on screen beside a retry, and studio checks
every write itself.

**What a page loads** is its own script and one that holds whatever three pages or more use. The
scripts of the other pages follow two seconds later (`usePagesAtHand`). A page takes from a barrel
only what it uses, because the browser's build leaves out a module nobody takes a name from
(`vite.config.ts`). So none may act by being imported, which `src/imports.test.ts` holds.

## Studio's tables

Columns and types are in `packages/studio/domain/src/db`. Here is what they mean where the name does
not say it.

### Accounts

`user`, `session`, `account` and `verification` belong to better-auth, `user.github_login` to us:
better-auth copies name and picture from GitHub once, at the first sign-in, and the GitHub sync
writes all three on every load of the console, so a rename shows. Two GitHub accounts that somebody
merged share an address, and so one `user`: the `account` signed in with last is the one GitHub is
asked with. `jwks` and `passkey` are left from better-auth plugins nothing asks any more.

better-auth counts requests per address and path. A team shares one address, so reading a session is
not counted (`AUTH_RATE_LIMIT`). Only an answer that says there is no session signs somebody out.
Signing out ends the session of one browser, and Settings → Account ends all the others.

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
settings: `is_watched` (reviews), `is_docs_only_skipped` with `docs_paths`, `unreviewed_paths` (what
no review reads), and `is_agent_merge_allowed` (off by default). A row goes only when its
installation no longer holds the repository, never because one member cannot see it.

### Memory

**`memory_note`** is what the reviewer knows about a codebase, in 3 to 600 characters.

| Column | |
| --- | --- |
| `installation_id`, `repository_id`, `paths` | Where it applies: no repository is the whole account, no path every file. A repository given to another account takes its notes along. A path is a glob, and also the name of a file or folder as it is spelled: `app/[slug]` is that folder and all in it |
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
`item_kind` and `item_ref`. When a repository gets another name, its decisions, comments and history
go along, as old as they are.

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
held back is not recorded. `GET /api/alerts/firings` answers the newest of all, of one `ruleId`, of
an `organization`'s rules, or about one `repository` and the `projectIds` linked to it: an alert
about a review names no project, and its `url`, the pull request, says the repository. After a rename
that address changes with the decisions; the words stay as they were sent.

**`integration`** is a destination: Slack, Discord or a webhook. Its address is a credential, so it
is stored encrypted and never read back; `url_host` is what the console shows. One that another
`ENCRYPTION_KEY` encrypted counts as failing before anything is sent to it. A name and a password in
it are sent as `Authorization`. Deleting one takes it out of every rule.

### Keys, views and settings

**`api_key`** keeps the hash of a key, its first characters, and its scope: `read`, or `loop` for
what changes a pull request. A key is as good as its owner's access.

**`saved_query`** is a page's whole search under a name. A shared one opens for every member of its
account, and only its owner changes it. One that looks at a repository or an account goes along when
that gets another name. `tab`, `query` and `service` are how older ones were saved.

**`setting`** has one row per knob. A missing row means the default.

| Key | |
| --- | --- |
| `instance.name` | |
| `instance.limits` | Reviews at once, days to keep errors, days to keep logs and traces, what a project may send in a minute |
| `reviewer.settings` | Provider, models, effort, turns, budget |
| `reviewer.credential.<NAME>` | One provider key, encrypted with `ENCRYPTION_KEY`. General asks again for one that another key encrypted |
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
`repository_linked_at` is when that last led to another repository or account. `repository_id` and
`repository_owner_id` are GitHub's ids behind the link, empty until GitHub was asked. They count
while `repository_known_as` says the same as `repository`: a version from before them changes the
link alone. `last_event_at`, `last_log_at` and `last_span_at` say when each signal last came,
written every ten seconds at most; the console's test event does not count. `public_key` is the one
key a project had before `project_key`, and nothing reads it.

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
request. `stack_number` and `stack_position` name its stack and its layer there, 1 at the bottom,
and `stack_due_at` asks for a look at whether GitHub still counts the verdict. GitHub has no event
for a pull request that leaves its stack, so these are right again with the next word about it,
which is asked for after a day of silence. The size of a stack is kept nowhere, because it grows
without a word about the other layers. A repository heard of under a new name has its rows here and
in `review` renamed. One that takes a name another had begins anew: the reviews of the other, which
have its `repository_id`, are no part of its rounds.

**`review`** is one review of one commit.

| Column | |
| --- | --- |
| `status` | `pending`, `running`, `completed`, `failed`, or `superseded` when something newer took its place |
| `head_sha`, `base_ref`, `diff_scope`, `delta_from` | What was read: `full`; `delta`, which is what the author changed since the sha in `delta_from` and the files that the base branch changed as well; or `docs`, which asked no model |
| `is_asked`, `read_change` | Whether somebody asked for this reading; and what the change it is about is known again by: a fingerprint, and of each file the git ids of the version it was read on and of the one it leads to, which say whether the file has to be read again, where its changed lines begin and what the change did to its name, mode or existence. The fingerprint is empty when nobody can know the change again, and all of it null when GitHub names no versions |
| `verdict`, `loop_verdict`, `round` | What GitHub was told; where the loop stands; which round it was |
| `fixed_since_last_round`, `withdrawn_since_last_round` | Finding ids |
| `answered` | Findings that were answered on GitHub, as they stood, with how, by whom and when that was counted: its own after it ended, and those of the review before while it was read |
| `summary`, `unread_files`, `remarks` | A summary that starts with `Partial review` when parts were skipped; the files no model read; what else the reviewer went without, the files left out for `unreviewed_paths` among it |
| `memory_applied`, `memory_skipped` | The notes it was given, and those that did not fit |
| `model`, `verify_model`, `turns`, `cost_usd` and the token counts | A null cost means the provider named none, which is not free |
| `created_at`, `started_at`, `heartbeat_at`, `completed_at` | Asked for, left the queue, last seen alive, done |

**`finding`** belongs to a review. A review holds every finding that is open at its commit: new
ones, repeated ones, and blockers of earlier rounds that nothing settled. One that is answered on
GitHub, after the review ended or while it was read, is in `review.answered` and has no row until
the answer is taken back, so nobody who counts what is open has to know of it. `fingerprint` is the
id that survives the rounds, `since_round` where it began, `done_when` what settles it, `evidence`
the lines it quotes with any token in them masked, and `thread_url` its conversation. For a finding
that was checked again `recheck` says `open` or `unchecked`, and `recheck_reason` what is missing or
why nobody could tell.

### Errors

**`issue`** groups events, unique by `project_id` and `fingerprint`. `first_release` is kept here
because the event it came with is the first one retention deletes. `culprit` is the top frame of the
app's own code in the newest event that had one. The columns of the lifecycle mirror what studio
decided: `status`, `resolved_at`, `resolved_in_release`, `archived_until`, and
`archive_until_events` and `archive_until_users`, which are totals to reach. `regressed_at` and
`unarchived_at` are the last time a resolve did not hold and an archive ran out: when the event
arrived that showed it, or when a snooze was over. A later decision keeps both.

**`event`** is one error as the SDK sent it, unique by `project_id` and `event_id`, so a retry is
stored once. `user_key` is a hash of the user's id, else email, else IP, else name: counting people
needs no more. `payload` is everything the SDK sent until the event expires. The console hides the
values of credentials and any card number when it shows one, and leaves out a terminal's colors.
`message` and an issue's `title` are stored without either, because alerts and reviews repeat those.
Rows older than that are read the same way (`columnWithoutCredentials`).

**`release`** is a version of a project, made by the first event that names it or by a deploy.
`repository` and `commit_sha` may be null: the project's repository counts then, and a version that
is a sha or ends in one. **`deploy`** says that a release went to an environment, and the newest per
environment is what runs there. **`release_commit`** is a commit the release brought, with its files
and pull request; `commits_synced_at` on the release says that they were read.

### Logs, traces and usage

**`log_line`** and **`span`** are append-only and deleted by age. `environment`, `version` and
`owner` come from the exporter's resource and are columns, because the console filters and groups by
them. A service has no table: it is whatever name the rows carry. A span's start keeps microseconds,
which put the spans of a short trace in order. The rows keep what was sent. Whoever reads them, in
the console or over `/v1`, gets them without the values of credentials and card numbers, as with an
event. A filter compares with what was sent.

**`usage_day`** counts what was stored per UTC day, kind and project. It outlives the rows and the
project. A counted day has a row even at zero, so a day without one is unknown. A count never
shrinks. `refused_errors` and `refused_telemetry` count requests a limit turned away. They leave no
row behind to count again, so they are added up as they happen, and `/v1/usage` leaves them out.

## Postgres

Both databases are plain Postgres 17; whiskers' is the one that grows.

- **Time is a BRIN index** on `log_line.timestamp` and `span.start_time`: a few pages for the whole
  table where a btree grows with every row. It does not order, so a list reads the newest slice of
  its window first and widens it until the page is full. New pages enter it within a minute
  (`autosummarize`). Otherwise they wait for a vacuum, which a table that only grows gets once a
  fifth of it is new, and until then every read goes through all of them.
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
  API key does not outlive its owner's access. Somebody without any account is also looked up when
  they come back to the tab, for they may have installed the App meanwhile. Where the worker has to
  ask (`github-access`), an answer stands for ten minutes, 15 seconds for somebody who presses *Sync
  now*, and a minute when it let nobody in. When GitHub does not answer for an account, nothing about
  it changes. Somebody who took their consent back on GitHub signs in again before their own sync
  runs; any other failure is said as one, and may be tried again.
- **A reinstall is the same account.** It gets a new `installation_id`, and the next sync moves
  everything over from the old one: approval, members, memory, rules, destinations, saved queries
  and decisions.
- **An approval can be taken back** by somebody who belongs to another approved account, so nobody
  locks themselves out. Memberships go and the account's rules are muted at once; the rest stays for
  the day it is approved again.
- **There are no roles.** Every member sees the errors, logs, traces and reviews of every approved
  account, and decides about its issues and log patterns. What studio keeps for an account is for
  its own members, all alike: repositories and what is decided about their pull requests, rules,
  destinations, notes and shared queries.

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
  S->>S: open again, timeline, the alerts of a regression
```

- **Only that project's ids count**, on both sides.
- **When the worker does not answer**, studio keeps the decision with `mirrored_at` null, says
  `mirrored: false`, and sends it again every half minute. Until then the lists show the issue as it
  was. One that the worker refuses holds up no other, and waits twice as long before each new try,
  an hour at most.
- **A snooze ends with its time**, whether the error happened again or not: the worker looks once a
  minute (`endSnoozes`), and the issue is in the inbox again. Every other archive ends with the
  event that fulfils it.
- **Resolved in the next release** remembers the project's newest release, which an old client that
  failed last is not. An event brings the issue back only when its release is another one *and* first
  reached the project after the decision. An issue whose events name no release is resolved now, and
  the console says so.
- **An undo sends what was held before** (when it was resolved, the release, the totals), and the
  worker puts that back instead of deciding again.
- **The way back is told at once, then every minute until studio answers.** What the worker did not
  get to say before it was stopped, the next one says: it looks 15 minutes back, as for the alerts.
  The entry carries the id of the event behind it, or of the moment a snooze was over, so a repeat
  changes nothing and a late one leaves a newer decision alone. The timeline and the alerts of a
  regression are one transaction.

## Alerts

Studio keeps the rules and the secrets, the worker evaluates. CI follows one error all the way, from
an SDK through both builds to a webhook: `bun run repo smoke --then 'bun run test:alert-path'` names
the part that breaks.

**Every minute** the worker reads the rules and looks at what is new since `last_evaluated_at`:
issues, finished reviews, and event counts for the rates. It posts one `fire` per subject and then
`evaluated`. A pass reads up to 20 matches per event trigger, and all triggers of a rule stop where
the first of them had to, so what came later waits for the pass that gets there and is told once.
None looks back past 15 minutes: of more than about 300 errors at once the rest shows in the console
only, and what still waits for them by then is told out of turn. Regressions do not wait for the
loop: they fire with the transition above. An archive that ran out alerts nobody: the issue is back
in the inbox.

- `new_issue` means the first event that passes the rule's filters, so a bug known in staging still
  alerts the day production sees it. It and `issue_frequency` look at unresolved issues;
  `error_rate` counts every event of the project.
- `issue_regressed` fires with the event that opened the issue again. When that one was staging's, a
  rule for production hears from the loop of the first event there. One of an older release that ran
  there before, with an event of any level, does not count: it is still in the wild, and no fix
  failing. Nor does an issue that somebody archived since it came back, also once that ran out.
- A muted rule misses what happens meanwhile, and nobody is told of it later: armed again, it goes
  on from that moment.
- `needs_human` and `mergeable` fire on the review that brought an open pull request there,
  `review_failed` once per push, and `blocking_review` once per round, again only when the round
  goes on with a blocker that the review before it did not have. A decision can move a finished
  verdict, so the recompute asks too (`alertOnRevisedReview`).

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
project's linked repository is the account's login, or GitHub's id behind the link is the account's,
which holds through a rename. A project without a repository belongs to nobody and counts for every
account. Reviews follow the account, by its login or by the App's installation there; a project
filter narrows them to those projects' repositories. So a rule that somebody made for one project
goes on about its errors when the repository gets another owner, and not about its reviews: its page
says which project that is (`lostReviews`).

**Default rules.** A new project gets "new or regressed issue in production, to every destination,
once per issue in 30 minutes" on the account that owns it, or on every account when it has no
repository. Linked to another repository, the rule moves to the new owner with its history. An
account that comes in later gets the rules of the projects that were there before. A rule somebody
deleted stays deleted. An environment is matched letter by letter, so an app that says `prod` sets
none of them off: the console says so of a rule whose environment no stored event names.

**Waiting.** A rule on an account without a destination is `waiting`, whoever wrote it, and the
first destination arms it. `/api/alerts` answers it as `muted` with `isWaiting`, for a console from
before the state.

**The preview** in the editor runs the same conditions and the same throttle over the last seven
days. A value the worker refuses is a 422 with its reason, no answer from it a 503.

## The life of a review

The `review` table is the queue. A webhook is answered once its push is in it, any worker may start
what waits there, and a push survives the process that heard of it. Only the newest commit of an
open pull request gets in, and only once, unless somebody asks again.

```mermaid
stateDiagram-v2
  state "superseded (interrupted)" as interrupted
  [*] --> pending: push, new base, Re-run, mention, console, MCP
  [*] --> superseded: push while paused, if the branch requires the check
  pending --> running: oldest first
  pending --> superseded: newer push, closed
  running --> completed: a verdict
  running --> failed: a permanent error, or no attempt left
  running --> superseded: newer push, new base, closed, paused
  running --> interrupted: worker gone before the round was stored
  interrupted --> pending: queued again, twice per push
```

- **Admission.** One review runs per pull request, and across every container as many as
  `instance.limits` allows, asked at each start. Both are counted in the table under one advisory
  lock (`REVIEW_STATE_LOCK`), which also orders everything else that changes a push, its review and
  its pull request.
- **The newest commit wins.** A waiting review is dropped at once. A running one asks at its
  checkpoints whether it still has a point, and whether its repository was paused: before the model
  is asked, before each retry, before anything is posted. It asks GitHub, whose word can be ahead of
  its webhooks. A review dropped or stopped this way posts nothing, and whatever ends `superseded`
  is no round and no base for a delta.
- **Heartbeat.** A process touches the rows it runs every 30 seconds, and all that wait. A running
  row quiet for three minutes has lost its worker; age alone says nothing, since a review may wait
  out a usage limit. One container claims it. A round that was stored it tells; else it closes the
  row and queues the push again. The third loss on one push is a failure, because the push may be
  what stops the worker.
- **SIGTERM** starts nothing new and dates the heartbeats back, so the next container takes over
  within half a minute. What is on its way to GitHub gets up to 20 seconds, and whoever waits for an
  answer that is not done by then is told so where they asked. A mention, a resolved conversation, a
  decision from the console or an agent's reply that comes meanwhile is refused and sent again; a
  push is taken and waits in the table.
- **Paid for once, told once.** A round is stored with its findings before anybody hears of it, so a
  worker that stops does not have it paid for again. Nor does a GitHub that is away: it is offered
  the review for 17 minutes, however long the model took to answer. One that refuses it (422) may
  only mind a single inline comment, so it is offered the review once more with every finding in its
  body. When it refuses that too, or stays away longer, the review fails and keeps nothing it found,
  and another one has to be paid for. Every posted review ends with its row's id in a hidden mark
  (`<!-- whiskers-review … -->`). Where nobody knows whether GitHub has it, that mark is looked for
  first, and only what is missing after it is caught up on: the check, the conversations, the
  lessons, the brief. A stored round is handed on once; a push that stops the next worker too is
  read again.
- **The check** is `queued` with the row, `in_progress` with the start, then `success` or `failure`
  with a verdict, `action_required` after a failure and `cancelled` for a push that was not
  reviewed. `neutral` is never used for a failure, because GitHub counts it as passed: it is for
  what no merge is to wait for. The check is finished before the row is closed. GitHub goes by the
  newest run, so every review that is asked for opens one, and the last one of a commit finishes all
  that are open. A result GitHub does not take is offered again.
- **A pause locks no branch.** What comes to a paused repository is closed unread at once, and its
  check passes as `neutral`, where the base branch requires that check (`review/run/paused.ts`).
  For a layer that is the branch its stack goes to, so one that joins a stack is looked at again.
  Elsewhere nothing is written: a repository that never wanted reviews gets no check on every push.
  A commit that is the head of several open pull requests passes where one of them waits for it.
  A review that waits or runs, and *Re-run*, end the same way; a verdict that stands is left alone,
  and one that held its commit goes on holding it when the pause cut a second review short.
  While GitHub does not say what the branch requires, the event is a failed delivery and asked for
  again, because no other one would come to open the branch. Auto-merge that a coding agent turned
  on was to wait for a review, so it is turned off before the check passes, also on the layers
  above, which would take this one along.
- **One commit, several pull requests.** GitHub keeps one check for a commit, so each run carries
  the number of its pull request (`external_id`) and a review finishes only its own. The check shows
  the last word on one of the open pull requests with that head, and is green only while all of them
  may be merged (`review/check-run/finish.ts`): before a verdict that clears one goes out, the last
  word on another that has a blocker or was not read is said again as the newest run. When a pull
  request closes or gets another push, those it leaves on the commit are weighed again. *Re-run* on
  a check is for its own pull request, *Re-run all checks* for each of them (`review/run/rerun.ts`).
  One that GitHub is silent about is queued as we know it: another delivery of the event would have
  the others read twice.
- **A merge queue** waits for the required checks on commits it builds itself. `merge_group` is
  answered at once, from the database (`review/merge-queue`): the name of the queue's branch says
  which pull request is last on it, and the check carries what stands there. A review whose verdict
  is on GitHub while its row is still open counts already, because that green check is what let the
  pull request into the queue. A decision turns the check green some seconds before the row follows,
  and the answer waits for that (`betweenDecisions`). `neutral` stands for nothing to go by: a
  paused repository, a commit from while it was paused, no review, a branch that names no pull
  request. When GitHub does not take the check in time, or studio does not say which blocker of a
  green pull request was dismissed, the answer is 503, and the event is asked for again.
- **A renamed repository** keeps its id. The rows take the new name from the next `pull_request`
  webhook or look at the names, but the merge queue, a mention or a resolved conversation may be the
  first to use it, or come late with the one from before. These go by the id: when its rows have
  another name than the event, GitHub is asked about the pull request first
  (`review/run/renamed.ts`). While GitHub is silent, the event is a failed delivery and asked for
  again.
- **A new base branch is another diff**, whichever webhook names it first; the one about it
  (`edited`) may come after a push, or never. The branch and the review it asks for are stored in
  one transaction. A verdict stands only for the branch it was about (`base_ref`), and its review
  passes it on when the change turns out to be the same.
- **The last word on a commit is its newest review.** While a second reading waits or runs, and also
  when it broke or was dropped, the verdict before it clears no merge (`isCurrentHead`). A whole
  reading that was asked for stays owed until a review finishes: if a push comes first, its review
  reads everything, also what was read before (`is_asked`). A push back to an older commit is
  reviewed again when another one was reviewed in between, because the newest round alone holds the
  decisions made since.
- **A stack counts only what was said in it.** GitHub lists a review from before a pull request
  joined its stack and does not count it, so `standingVerdict` compares the bot's last word with the
  moment GitHub names (`ADDED_TO_STACK_EVENT`). Not so on the lowest layer: it goes into the branch
  it went into before, and what was said there still counts. The joining is heard by `stacked`, or
  by a stack the row does not know, whatever names it first, and sets `stack_due_at` with it. A
  recompute then says the same verdict again, if it stands and came too early. One worker at a time
  has that look, for five minutes, and it is done once GitHub shows a verdict that counts.

## The fix loop

A coding agent pushes, whiskers reviews, the agent reads the verdict and pushes again until the pull
request is `mergeable`. A person merges, or the agent where the repository lets it. What people see
of it is in [`reviews.md`](reviews.md); these are the rules behind it.

- **Finding ids.** `wf_` and six hex digits of a hash over the pull request, the file and the title.
  The inline comment carries it in a hidden `<!-- whiskers-finding wf_… round=N -->`, so the next
  round reads it back from the conversation, or without one from the row of the last review. A
  finding matched to an earlier one keeps its id and its `since_round`. Two findings never share an
  id in one round. A model words a finding anew each time, so in one file half of the words of a
  title make a match (`review/settle/similar.ts`). One sentence about two pieces of code is two
  findings all the same, `saveUser` and `saveOrder`: else the second takes over the conversation of
  the first, or goes with its dismissal. On one pull request a title worded alike matches in the
  file beside it too, since a model files one claim on file after file: what a person has answered
  is not raised again there. A blocker that still stands in its own file is not that claim, and a
  dismissal made on another pull request counts for its own file.
- **Verdict.** Over every open finding: any `critical` is `blocked`, any `high` is `needs_changes`,
  a review that skipped a part is `needs_changes`, else `mergeable`. A finding the model rates lower
  the second time keeps the severity of its open conversation. `needs_human` replaces the first two
  at round 5 (`MAX_ROUNDS`), and when two pushes in a row left the same blockers though each was
  looked at both times and none was settled in between; and it is the verdict when nothing blocks
  and all that was missed is too long to read. `mergeable` is exactly when the bot approves.
- **Coverage.** `planChunks` cuts a file longer than the provider's chunk at its hunks, and inside a
  hunk when it has to, repeating the file header. Unread are the parts past the eighth, a line
  longer than a chunk and a part no attempt got an answer for, and of a change that is read from
  GitHub's list a file it sends no patch for and those past the 3,000 it lists. After a partial
  review the next push reads the whole pull request again, unless all that was missed is still too
  long or was listed as not reviewed since.
- **What nobody reviews** (`isReviewable`) is no gap in that. The repository's `unreviewed_paths`
  are asked first, by the matcher of `docs_paths` (`isListed`), then the built-in `SKIP_PATTERNS`.
  Only studio sends that list: nothing in a pull request or a comment changes it. A push after a
  file came off it, also one of docs alone, is read whole, because no review saw what the file had
  changed before, and so is one that moves a file to where files are read (`isOpenedNow`,
  `isMovedIn`). Which files the last review left out stands in its remark, by name or, past the
  first five, by pattern. Of a file that moves to where nobody reads it, the reviewer is shown the
  move alone, and once (`planChunks`).
- **File names.** `pathOf` alone reads a name from a diff, so a finding, its comment and the next
  round all mean the same file, also when git quotes the name in its header. A model may leave a
  space or a quote out of it: the finding stays with the file whose lines it quotes. Only a line
  break has no place in a name of one line. Such a file is read like any other, as `a\nb.ts`, but
  GitHub does not know it by that, so what is found in it stands in the review's own text.
- **A model's words** are stored the way they are posted, with nothing left in them for GitHub to act
  on (`inert`): `@param` and `<T>` are set as code, because the first would tell a stranger of that
  name and the second vanish as HTML, and a fence offers no commit. A finding's title has to read
  the same everywhere: `ignore` and 👎 take it from the comment, and the console finds the finding
  by it.
- **Delta.** What GitHub compares since the last reviewed commit is the author's, unless a merge
  commit is among the new ones. Then it also holds what the base branch has, so `narrowDelta` keeps
  the hunks that change a line the pull request's own diff shows, and another name or mode where it
  shows the same. A file that the pull request only renames has no line of the author's, whatever
  the base branch writes in it. What the author takes back beside a merge is in no diff any more, so
  `read_change` keeps what the change had. A push that undoes a name, a mode, or a file that the
  change added or removed is the author's. In a file that the base branch left alone since it was
  last read, every hunk is (`isLeftAlone`). In one that it changed as well, a hunk is theirs where
  the change had lines of its own then, also when a conflict was solved with all that the base
  branch has. That one is read whole, with what `takenBack` finds beside it. A file that is gone
  went by the author when the base branch has it or never did, also where git pairs it with another
  one. When nothing is left, the author pushed nothing and it is no round. Open blockers are checked
  all the same, since a merge can bring the fix in. They go with their lines, and so do their
  conversations: such a review is done before GitHub has counted them anew.
- **The same change** (`sameChange` in `review/delta`). GitHub compares a rebased commit with
  nothing, so a review keeps what to know its change by: a fingerprint of each file's path, its mode
  and the lines it adds and takes out, and beside it the git ids of each file before and after it,
  and where each run of those lines begins and how long it is. The lines around them are the base
  branch's to change, and not in it. If the next commit or base branch has the same change, the round
  keeps its number, also after a merge that wrote a line beside the author's. A finding goes with the
  run it is in, or else nearest to, for the base branch may have written between two of them
  (`placeSince`). So does its conversation: GitHub names the commit on which it last counted a line,
  which may be that of an earlier round. An open blocker keeps what was said of it when both commits
  hold the same files, and is checked again otherwise.
- **The same place.** Equal lines can stand twice in a file, as in a list of roles, so the
  fingerprint alone does not do. In the same version of a file the same beginnings are the same
  place (`rebasedFiles`). Where the base branch brought another version, nobody looks for the place.
- **Read again** is each file made from another version than the one it was read on, with all that
  the pull request changes in it: after a rebase, and after a merge (`mergedFiles`), which may come
  beside commits of the author's and give the file another name. So is a file that a merge made part
  of the change without a line of the author's, or a base branch that somebody wrote anew, because
  nobody has read it. The reviewer is told which files these are, why they are shown once more and
  in which of them the push took something back, and judges them as if nobody had. A suggestion in
  one goes when the reviewer does not raise it any more. A file that the author only begins to
  change in that push is shown whole as well, as theirs, and so is one that git shows by another
  name since the push. That another file began as the same version, as empty ones do, never makes
  one count as read.
- **What counts as read.** Each file counts as read in the version that the last review had of it.
  A file that is too long to read changes nothing about the others: it is named in every round, and
  holds each approval. After a review that got no answer for a part all is read (`isBase`).
- **Which diff is read.** GitHub's diff of a pull request can be of another push than the commit, and
  there is none past 300 files or 20,000 lines. So `fetchChange` takes the one between the commit and
  its base, up to 200,000 lines. Where GitHub does not give that, the other one has to do: it still
  tells which files the base branch changed as well, but nobody knows the change again, and no push
  and no docs-only pass makes up for that: after the next rebase all is read. A larger change is read
  from GitHub's list of files, which names no versions, and a merge has none of them read again.
- **Not before GitHub is done.** GitHub names the new base branch of a layer some seconds before it
  pushes the rebased commit, and until then the diff holds what was merged from below. Such a review
  waits for that push, a minute at most.
- **Checked again** (`review/recheck`). After every push one question goes over all open blockers of
  earlier rounds that nobody answered, 12 at most: does what `done_when` asks for hold in the code
  now? It gets each claim with what was said on it, the code around its place and around the places
  those words name, and what changed since, in whichever file. One that nobody reviews is kept out
  of all that, and a blocker in it is `unchecked`. The Claude checker answers in the review's own
  checkout, else the review model in one structured call. `fixed` and `withdrawn` count only with a
  line of code that is in the file at that commit as it is quoted, and a comment is no such line.
  Everything else leaves the blocker open: `open` with what is missing, or `unchecked` with why
  nobody could tell. A pull request that no longer changes the file lets go of its blockers without
  a model, unless they are about how it left: a part of the change that the author took back. After
  a force-push that changed no file the last answer stands, if there was one and nobody wrote under
  the blocker.
- **A blocker somebody opened again** stands on their word while the code is the same, and later
  needs a line written since: a check that was wrong once would repeat itself on the same code.
  After a force-push nobody can tell which lines are new, and a person settles it.
- **Let go.** The bot resolves the conversation (`resolveReviewThread`, which takes the App's write
  permission for contents) and then says why: `Fixed in <sha>.` or `Withdrawn.`, the reason, and a
  link to the line. Where GitHub refuses, it says that, with a hidden mark so that the open
  conversation does not pass for one somebody opened again. A conversation the bot closed settles
  nothing by itself: raised again, the finding is open and keeps its id. One it closed without a
  word, for a 👎 that is gone or because its worker was stopped, is opened again while the finding is
  open.
- **Whose word counts.** `isInsider` is the one rule, for conversations, reactions and mentions:
  GitHub's `OWNER`, `MEMBER` or `COLLABORATOR`, else write permission, never a bot. An insider's
  `ignore`, 👎 or resolved conversation is an answer, and to a suggestion so is any reply; a mention
  that asks for something is not. Whatever else is written under a finding reaches the next review
  as remarks: of each conversation the last five, in the room of one. A dismissal in the console
  counts by `file:title`, under any title the finding has had. GitHub leaves a conversation with the
  name its file had, so a settled one is looked up in the file by its new name before anything is
  raised (`inRenamedFiles`). Decisions are read when a review starts, and again when the model is
  done.
- **Disputed** (`agent-replies`, `review/ruling`). A coding agent's `disagree` has the finding
  checked right away, by the Claude checker in a checkout of its own, else by the mention model over
  the file and the places the objection names. A withdrawal counts only with a quoted line, as
  above, and the review the finding was open in then names it as withdrawn, or the one under way by
  then does. Why one stands is kept on it like the reason of a later round's check, so an agent reads
  it as `still_missing` and the next round is asked with it. The answer carries a hidden
  `<!-- whiskers-ruling … round=N -->`, which keeps it to one ruling per finding and round; a check
  that failed may be asked for once more. While a review waits or runs, that review's own check is
  the answer. `fixed` always gets that one, and it is no ruling on an objection: an agent whose fix it
  overlooked can still disagree in the same round, and name the line.
- **Recompute** (`review/recompute`). A decision made later counts without a push or a model. It is
  asked for by `ignore`, a 👎, a conversation resolved or opened again, a stack that was joined, and
  studio after a finding is dismissed or brought back. It weighs the last completed round again and
  corrects the check, the bot's review, the stored findings, the conversations and the merge brief.
  A finding whose answer was taken back is open again on that round, whichever round had raised it.
  While a review waits or runs, it waits for that, and for one that begins while GitHub is being
  told: the round before that one stays as it was. Once the head has moved, the next review counts
  the decision, and the conversations follow when that one has ended. It does nothing once the pull
  request is closed or GitHub shows it no more, but what the console dismissed leaves the lists at
  once. A docs-only push weighs the last round the same way, and so does `merge_pr` before it merges.
- **Status.** `/internal/loop/status` says where the newest push stands: `queued`, `running`,
  `completed`, `failed`, `none`, `paused`, `closed` or `superseded`, beside what the last finished
  review said. GitHub is asked only when its webhooks have not named the commit in question, for
  four seconds at most, and its answer serves for 15. `POST /internal/loop/review` starts another
  review after a failed one, or after one that left a part or a blocker without an answer. It
  refuses once three reviews of a push ended like that, and after `needs_human`. The status says
  beforehand whether it would start one (`mayAskAgain`), how many open layers a merge would take
  along (`openLayersBelow`, of which its own verdict says nothing) and what the bot is called
  (`botHandle`), and studio tells an agent by those what to do next.
- **Merging.** `/internal/loop/readiness` adds what GitHub says of the current commit: every check
  run and commit status (`ci`), whether the App may read statuses, and the state of the pull
  request. For a commit without any `ci` is `pending` in the first minute of its review, because its
  CI may not have begun. Where none comes (`[skip ci]`, a path filter), what failed or still runs on
  the last reviewed commit with any CI counts, named `build on 1a2b3c4`. A push that brought nothing
  of the author's to read, as docs, a rebase or a merge of the base branch do, has its verdict at
  once or in seconds, before most checks begin, and may run only a quick one: its own green counts
  after that minute, and for each check it did not run, what the commit before it says. What such a
  verdict rests on is in `restsOn`. Studio adds whether the repository lets agents merge.
  `/internal/loop/merge` weighs the verdict again, checks all of it once more and merges with the
  commit it checked, so GitHub refuses when a newer one has landed. It leaves a merge to GitHub only
  where that waits for a verdict: not while reviews are paused, nor with a commit from then, its
  own or that of a layer below (`unreadReason`).
- **Merging a stack** (`review/merge/together.ts`). GitHub merges a layer with every open one below
  it, only through `merge-async`, and that is also the way into a merge queue. `stack.below` in the
  readiness says how each stands, and the method follows the rules and the history of the branch the
  stack goes to. The request names the commit of one layer, which speaks for the others: each is
  checked and has to be in the one above it. If one is pushed to after that, the stack is no longer
  linear, and GitHub merges none of it. To count what people decided takes a second a layer, and
  GitHub's merge about as long. The readiness waits eight seconds for GitHub to speak of the pull
  request, and 15 more for the layers below it; a merge has 35 in all. When they are over before
  GitHub was asked to merge, nothing is merged, and the answer says that a lower layer can go first.
  After that the merge goes on, and the next call finds it instead of starting another, or says why
  GitHub refused it meanwhile. The worker keeps that in memory: one that started anew asks again.
- **Contract.** `ReviewContractSchema` in `whiskers-domain`, built by `getPullRequestContract`: the
  same JSON at `/v1/reviews/pr/:owner/:repo/:number` (with `?sha=` for one commit) and at the end of
  the check's details.

  | Field | |
  | --- | --- |
  | `pr`, `head`, `round`, `verdict` | |
  | `blockers`, `suggestions` | `{ id, since_round, file, line, severity, title, done_when, evidence, thread }`, and `still_missing` or `not_checked` on one that was checked again |
  | `fixed_since_last_round`, `withdrawn_since_last_round` | Ids |
  | `incomplete` | `{ skipped, total, reason, files, more_files }` when a part was not read. `no_answer` is worth another review, `too_long` is for a person |
  | `remarks` | What else the reviewer went without, a sentence each, when there is any: the files the repository has left out, for one |
  | `is_replaced` | A later review took its place, or was meant to: do not merge on it |
  | `bot_handle` | What people call the bot by on GitHub |

  GitHub takes 65,535 characters in a check, so a longer contract leaves out its suggestions there,
  then its lightest blockers, and says how many. A review that would be too long leaves out the
  lightest of the findings that are on no changed line, the only ones in its own text.
- **Merge brief** (`review/brief`). Built from the rounds that are stored, without asking a model or
  GitHub. A blocker that a person settled is named from the answers kept with them. A newer head
  that a pause or a failed review left unread makes it *Out of date*.

## Review providers

`packages/whiskers/service/src/review/providers`. The settings pick one implementation of
`ReviewProvider`: `openrouter`, `ai-gateway` and `openai` share the path that asks once per chunk
and differ in how the model is made; `claude` runs the Claude Agent SDK over a read-only checkout.
The worker lays studio's settings over its env (`applyStudioReviewer`) and builds the provider again
only when they change.

A provider opens one session per review and answers per chunk. Grounding, settling and the verdict
are the same for all. A `ReviewProviderError` is about the provider and not the chunk: a transient
one (rate limit, overload) goes to the review's own retry, which waits up to 15 minutes for a limit
to reset; a permanent one (a refused key, an unknown model) fails the review with its message. A
review that got nothing but useless answers, unreadable ones or an agent's runs that came to nothing,
fails at once too: starting over would pay for them again.

The bot is read-only, so the agent runs in the worker's process and its boundary is the tool layer:
`Read`, `Grep` and `Glob` behind a guard that refuses paths outside the checkout, no network tool,
no settings of the repository or the machine, and an environment made from a list of names that
holds none of the worker's own secrets. The checkout is shallow, cloned with a token that can only
read contents, without `.git`. The parts around the SDK (`providers/agent`) know nothing of Claude,
so another agent SDK fits beside it.

`/internal/reviewer` says who reviews, who checks, who answers mentions and under which handle, which
keys the worker holds, and every problem among them by the name of the variable that mends it,
GitHub's included.

## What a project may send

The key in a DSN is public: whoever opens the page can read it. So each project has two budgets,
**errors** (an envelope or a `/store` that brings an event, a deploy report) and **telemetry** (each
log line and each span). A budget holds one minute's worth, 600 and 30,000 unless `instance.limits`
says otherwise, and refills evenly. It lives in the worker's memory while a project sends.

- **An empty budget is noticed before the body is read**, or after its first line where that names
  the key. The answer is a 429 with `Retry-After`, the whole seconds until something fits again, 60
  at most. A Sentry SDK gets `X-Sentry-Rate-Limits` beside it, which holds back errors and nothing
  else it sends.
- **A batch goes in whole.** One bigger than what is left takes the budget below zero. An exporter
  sends a refused batch again as it was, so one that never fits would come back for ever.
- **What was read counts, whatever it held**: an event that is none, or a deploy report nobody can
  read, takes one error's place. A batch counts for its lines or spans, or for one per 16 KiB and one
  per 100 objects and lists in it if that is more. One that cannot be unpacked counts for 100.
- **Some things cost nothing**: an envelope of up to 1 MiB without an event, and the event the
  console sends to test a DSN.
- **Ingest does not ask studio.** It goes by the limits studio named last, which a loop asks for
  every minute.
- **What was turned away is said** once a minute: a line in the worker's log, `usage_day`, and
  `refusedToday` of the project. It counts requests, not errors or lines: one is turned away
  unread, an SDK that was told to wait sends none, and an exporter's refused batch comes again.
  Studio forwards all that its line to the worker holds, and logs none.
- **An alert counts what was let in**, which by default is 3,600 errors in 5 minutes at most: a full
  budget and what refills in that time. A rule that waits for more never fires, and its page says so
  (`unreachableReason`). A high threshold needs a limit to match.

## Errors

**Coming in.** A Sentry SDK posts to `/api/:projectId/envelope` or `/store` with an enabled client
key. An envelope without one goes by the DSN in its first line, unless it is packed: a page that
sends its errors through its own server, past an ad blocker, has nothing else to show. The rest is
read once that key is known (`beginBody`). Of an envelope only the event is kept, and Sentry's
protocol has no more than one in it. An event may have 1 MiB and 100,000 objects and lists; a larger
one in an envelope is left out, with a line in the worker's log. A body may be gzip, deflate or br,
twice at most. An envelope may have 20 MiB, as sent and unpacked, because phones and games put a
screenshot beside the event; a body on `/store` is the event and may have 1 MiB, as may a deploy
report. Past that the answer is a 413, and a 415 for any other packing.

**Grouping.** An event belongs to the issue with its fingerprint: the SDK's, where `{{ default }}`
stands for the one the event has anyway; else the type and text of the error with the top frame of
the app's own code; else the message. The SDK says which frames are the app's. A language's own
library and installed packages are not, also where an SDK leaves that open or counts them in. What
changes from one occurrence to the next is taken out first: ids, numbers, dates, a query's values,
text quoted next to a frame, a bundle's content hash, the address of a page whose own script broke,
the folder PHP was deployed to (`releases/42`) and the line it writes into a closure's name. An error
that was never thrown and a message may bring the stack of whoever reported them: it names the
place, and is no part of the fingerprint. A key past 2,000 bytes is cut and hashed. A stack from a
browser or from React Native reads as the bundle sent it, because there are no source maps; its
minified names stay out of the key, so a new build does not open every issue again.

**Reading.** `GET /v1/issues` filters, sorts and pages. Three badges and `isReturned` are worked out
per read: `new` and `regressed` mean the last seven days, `isReturned` that an archive ran out in
them, and `spiking` an hour with more than ten events and more than ten times the hourly average of
the week before. `regressed=true` and `returned=true` ask for a list of their own, and
`attention=true` for every open issue that carries one of the four, which is what the inbox holds.
The event the console sends to test a DSN makes an issue like any other, but it earns no badge, and
the overview's series and totals leave it out.

**Deleting.** Retention takes events and never a title, so a person can delete an issue; a key cannot.
Studio leads, because it can ask again: it notes the deletion in the issue's history, then the worker
takes the issue's words and its fingerprint, and after that the issue with its events. What was
decided, said and alerted about it goes last. From the worker's first step on, the same error opens a
new issue. The sweep of issue decisions finishes what broke off, and a minute later takes what was
written in the same second. The words stay in log lines and spans until those expire, in what a
review or a memory note quotes, in messages an alert has sent, and in the databases' backups until
those are replaced.

`GET /v1/overview?range=24h|7d|30d` counts events, new issues, what came back, deploys and finished
reviews, by the hour, six hours or day. `projectId` narrows errors and deploys, `repository` or
`owner` the reviews; a project alone counts none of those.

## Releases

A release begins with the first event that names it, or with a deploy from CI. Its events, new
issues and environments are read off `event` and `issue`. When its repository and commit are known,
the worker reads the commits since the previous release through the App: the newest 50, with up to
100 files each. Each is linked to its pull request and that one's verdict.

A deploy report may name the linked repository as it was called before a rename, or after one that
nobody here noticed: it is taken when GitHub says that both names are one repository. The key in
front of that route is public, so nothing less points a project at another one. When GitHub is
silent the report gets a 503, and a 429 when GitHub was asked five times in ten minutes for that
project; both say in `Retry-After` when to send it again.

**Suspect commits** of an issue are commits of its first release that changed a file in its stack.
The last two parts of the path have to agree, and a compiled file (`dist/cart.js`) goes by the
source it came from.

`GET /v1/releases` with a `limit` answers a page, `{ releases, nextCursor, total, environments }`,
and without one the newest 100 as a plain array. What an environment runs now is read over the whole
scope, never over the page.

## Logs and traces

**Coming in.** OTLP over HTTP with JSON at `/otlp/v1/logs` and `/otlp/v1/traces`, with a client key
in `x-codewhiskers-key` or as a bearer. Protobuf gets a 415 that says so, and metrics a 404 that
does. A request may be 5 MiB as sent, and 20 MiB and a million objects and lists unpacked; past that
it gets a 413. It may bring 10,000 records: those past that, and any that cannot be read, come back
in OTLP's `partialSuccess`. An export is stored in one transaction, and while the worker or its
database is away the answer is a 503, because an exporter drops a batch that got a 500.

| Of a row | |
| --- | --- |
| `service.name` | The service; `unknown` without one |
| `service.version`, `deployment.environment.name`, `service.owner` | Columns of their own (`version`, `environment`, `owner`) and in `attributes` |
| Anything else the resource says | Not kept: a host's or a pod's name has to be an attribute of the line or the span |
| Text | A message without a terminal's colors. 8,000 characters of it, 1,000 of a span's name, 64,000 of attributes and as many of a span's events, 32 events. What goes past that ends in `…` |
| Time | A row from more than an hour ahead gets the time it came in: it would lead every list and outlive retention |
| Ids | Hex in small letters, however it was sent; one of zeros is none |
| An event's name | `event.name` in `attributes`, and the message where the event has no body |
| Spans | One that claims more than 30 days keeps no duration; one whose id is over 200 characters is refused |

**Reading.** All of it groups raw rows inside the window that was asked for.

- `/v1/logs` filters by level, text, trace, span, environment and `attrs`, up to 10 of them as one
  JSON object (`{"http.status_code":"500"}`), in the order of the lines' own time.
  `/v1/logs/volume` counts lines per bucket.
- `/v1/log-patterns` groups lines by their shape, and `issueId` names the issue whose message they
  only repeat. The hash of a shape is what an inbox item of kind `log` refers to.
- `/v1/traces` lists whole traces that began in the window, `before=<trace id>` pages on, and
  `errors=true` with a service or an environment means something failed there. `/v1/traces/stats`
  has their count, failures, p50 and p95.
- `/v1/traces/:traceId` returns the first 10,000 spans and, wherever they are, the first 100 that
  failed. `/context` has how many there are, its log lines and its issues.
- `/v1/services` lists who sent something, `/v1/services/stats` requests, errors, p50 and p95 for
  the 200 busiest. A request is a server span or the root of a trace.
- `/v1/telemetry/latest` says when the newest line and span are from, and when they arrived for a
  project that was quiet while 10,000 others came in. Null means that nothing was ever sent.

## Background work

There is no job table and no broker. Reviews wait in `review`; the rest are loops in the two
processes, each safe to run in two containers at once.

| In whiskers | Every | |
| --- | --- | --- |
| Heartbeat | 30 s | Touches the reviews this process runs, and all that wait |
| Sweep | 30 s, and at the start | Takes over reviews that lost their worker, starts waiting ones, offers GitHub the checks it did not take |
| Pull request state | 5 min | Asks GitHub about 25 at most whose state is a guess or that were silent for a day, and looks at the verdicts of those that joined a stack while no worker got to it. Corrects rows, and starts a review only for a new base branch |
| Open checks | 5 min | Finishes the checks of pushes another worker dropped in the last quarter of an hour without telling GitHub |
| Lost webhooks | 2 min | Reads the App's delivery log, which GitHub keeps for three days, and asks again for events that never arrived. The only way a push nobody heard of gets reviewed |
| Reactions | 1 min | Reads 👎 🚀 😕 on the reviewer's comments, and which conversations were resolved until GitHub sends their events. [How long](reviews.md#answering-a-finding) |
| Alerts | 1 min | Evaluates the rules, and says again which issues came back when studio has not heard of it |
| Intake | 1 min | Asks studio what a project may send, and stores how many requests were turned away |
| Names | 1 h, and at the start | Lists the repositories of every approved account, so that links and reviews follow a new name, and tells studio |
| Usage | 1 h | Counts yesterday and today into `usage_day`, further back after the worker was down |
| Retention | 1 h | Deletes logs, spans and events past their days |

| In studio | Every | |
| --- | --- | --- |
| Issue decisions | 30 s | Sends the worker what it did not take, finishes deletions, and tells the consoles |
| Alert deliveries | 1 min | Takes up deliveries a restart cut off, and arms rules that wait beside a destination |
| Memberships | 1 h | Asks GitHub again about every membership older than a day |
| Open sockets | 5 min | Closes those whose session or access is gone, with one question for all of them |

**GitHub's hour.** An installation may ask GitHub 5,000 things an hour, GraphQL counted apart, and
Octokit does not fail after the last one: it sleeps until the hour is over. So what only looks
around asks for little. The reaction scan sends the `ETag` of the last answer, and GitHub does not
count one that says nothing changed; which conversations were resolved is one question for up to 50
pull requests, and none once the App is sent `pull_request_review_thread`. With less than a fifth of
its hour left, an account's scans wait for the next one. Accounts are scanned side by side, so one
that waits holds up no other.

**An installation that moved.** Which installation holds a repository is remembered for an hour.
When GitHub refuses its token, or knows nothing of the repository, the worker looks again and
repeats the request once. So an App removed and installed again, or a repository that moved to
another account, needs no restart.

**An answer that breaks off.** Octokit takes one for an empty answer: a diff that did not arrive would
pass as "nothing changed", a list of checks as "no checks", and in studio a person's organizations as
none. So what is read has to arrive whole, within a minute (`packages/shared/octokit`); what does not
is an error like any other, tried again and then told. A write is done once GitHub says so, and is
not sent again for the rest of its answer.

## Deploying

Each app migrates its own database in the start command, in the new container, while the old one
still answers. Every pending migration is a transaction of its own, so one that waits for the version
still running holds nothing an earlier one locked, and each has to suit that version by itself. A
build fails on a migration that a deploy would skip: Drizzle applies only what is stamped later than
the last one a database has.

**The old code runs on the new tables** for as long as that takes, and two containers of each app
run side by side. So a migration adds, a column somebody reads goes one deploy after its last
reader, and a new word in an answer waits for tabs that know it.

**A script is kept for a year, and that one is missing never** (`missing-assets.ts`): between the two
containers the old one is asked for files of the new one, and what a CDN keeps outlives the deploy.

**A migration that changes busy tables begins with a lock where the worker's own writes begin**, or
the two wait for each other: `project`, where a deletion starts, then `log_line` and `span`. `issue`
gets none of its own, because ingest reads one before it writes it. `review` and `finding` come
after the worker's advisory lock, and both at once (`0020` in
`packages/whiskers/repository/src/db/drizzle` is the pattern).

**A stop is short.** From the signal on a server lets nobody new in, while the proxy sends it requests
until the container is gone. So studio answers whoever only waits at once (an agent is told to call
`wait_for_review` again), gives requests under way ten seconds and an alert on its way three, and
then leaves, whatever still has a timer in it. The worker stays open while its reviews are handed
over, 25 seconds at most, and gives its last requests four. `smoke` tells both to stop, too.

**Coming from a version up to 24 December 2026**, deploy studio first. It did not send the internal
token with what it reads of the worker, and today's worker answers nothing without: until studio
follows, the console stays empty. Webhooks, errors and telemetry arrive meanwhile.

**Going back** one version needs nothing, with one exception: a studio from before 25 December 2026
does not know a rule that waits for a destination. Before going back to one, mute those on its
database: `update alert_rule set state = 'muted' where state = 'waiting'`.

## Known limits

- **Studio runs once.** The bus behind `/realtime` lives in its process, so a second replica would
  announce to its own consoles only. A bus both can reach, such as Postgres `LISTEN`/`NOTIFY`, would
  lift it. Whiskers may run several times.
- **A connection pooler has to let two settings through**: `TimeZone` on both databases, and
  `plan_cache_mode` on whiskers'. PgBouncer passes on the first and refuses the second: name it in
  `ignore_startup_parameters` and set it on the role instead,
  `alter role <role> set plan_cache_mode = force_custom_plan`.
- **An outgoing proxy that allows by host name refuses webhooks.** An alert's address is resolved
  and checked, and then connected to by that address. Let studio out directly, or allow the
  addresses.
- **Each worker counts for itself what a project may send.** Two of them let in twice as much, and
  one that starts knows of nothing that was sent before.
- **An export delivered twice counts twice.** OTLP gives a batch no id. It happens when the answer
  to the first one got lost on the way; one the worker refused was never stored.
- **An alert may arrive twice** when the receiver takes longer than eight seconds to answer, because
  that attempt counts as failed. Answer first, then work.
- **A release keeps its newest 50 commits.** Deploy more often, or read the rest on GitHub.
- **A storm is told up to about 300 errors** per rule: 20 a minute, for 15 minutes back.

## Not built

| Left out | Because |
| --- | --- |
| Projects on studio's side, where the rule puts them | Ingest would need studio for every event, or a copy to keep in step |
| A table for jobs, or a broker | Reviews are their own queue; the rest are loops that can miss a turn |
| Usage pushed into studio | Machines produce it at volume. And a copy that stops moving would read as a quiet day instead of a worker that is down |
| Daily partitions, and rollups per minute | A time index and deletion by age carry seven days. Next when volume asks for it; after that TimescaleDB, then old rows as Parquet read with DuckDB, before any second database |
| A table of services, or of regressions | A service is the name its rows carry. When an issue came back is on the issue and in its timeline |
| A vector store for memory | Full text ranks a few hundred notes well enough, and people can see why a note matched |
| Roles, or members who see only some accounts | One team runs one instance |
| Commits pushed by the bot, and a sandbox for them | It suggests, people and their agents push. A reviewer that cannot write needs no sandbox |
| Source maps, debug files, metrics, and what a Sentry SDK sends besides errors | Not asked for yet |
