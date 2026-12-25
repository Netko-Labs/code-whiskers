# Architecture

Two databases, one rule.

> **studio owns what a human creates, configures or owns. whiskers owns what machines
> produce at volume.**

The test for any table: *if this database vanished, would a human have to re-enter
something?* Yes → studio. It just re-accumulates → whiskers.

Studio is the source of truth. Whiskers is a worker: webhooks, LLM reviews, ingest,
rollups, scheduled jobs. They talk over HTTP, never over each other's tables.

**CodeWhiskers is a self-hosted tool, not a service.** One team runs one instance against
their own GitHub installations. That is a design constraint, not a footnote:

- **There is no billing, no plan, no seat count, no quota tier.** Limits are operator
  settings, not entitlements.
- **Footprint is a feature.** The whole thing must run on a modest box next to its own
  Postgres. A design that needs a ClickHouse cluster to show a log chart is a design
  that does not get installed.
- **Defaults matter more than ceilings.** Tune for a team of ten with a handful of
  repos; make the numbers configurable for anyone larger.
- **`installation_id` is a dimension, not a tenant.** An instance may watch several
  GitHub orgs; it is not multi-tenant isolation and should not be built like it.

## Boundary contract

1. **No foreign keys across databases.** Whiskers stores `installation_id` and `repository_id` as
   plain values, and studio `project_id` and the ids of issues, reviews and findings. Referential
   integrity across a network boundary is a lie: a row has to read well when what it names is gone
   on the other side, and a deleted project is announced.
2. **Neither app opens the other's connection.** Studio reads whiskers through
   `/v1/*`, and through `/internal/*` what no browser or script may ask. Whiskers reads studio
   through `/api/internal/*`, and announces what changed through `POST /api/internal/events` — a
   refetch hint, never the data. Studio pushes it to open consoles over `/realtime`, a burst as at
   most one message a second each, next to what changed in studio itself (`triage`: whatever people
   decide, a finding included, `alerts`, `memory`, `repositories`: whether and how each is
   reviewed); the browser then reads through `/v1` and `/api` as before. What only the other may
   write, each posts there: whiskers a dismissal made on GitHub, a note it learned, an alert to
   deliver, an installation or a project studio has not met; studio a decision about a finding, and
   the review, reply or merge an agent asks for. One decision is stored on both sides, the **issue
   lifecycle mirror** below.
3. **One shared token, both ways.** The apps hold the same `INTERNAL_TOKEN` and present it as
   `authorization: Bearer …`; the other side compares it in constant time, and an unset token
   leaves `/api/internal/*` (studio), `/v1/*` and `/internal/*` (whiskers) closed rather than open.
   On `/v1/*` studio puts it in place of whatever the browser or script sent, once it knows who
   they are and that they may read; `/internal/*` it never forwards. Webhooks, ingest, OTLP and
   deploys pass through with their sender's own key. No route takes a body over 25 MiB, GitHub's
   largest webhook, and studio answers 413 past it. Ingest has tighter limits of its own; sign-in, a
   deploy report and studio's own routes take 1 MiB at most, because they parse a body before they
   know who sent it (`withBodyLimit`). The worker's open `/health` answers `checks.token` to whoever
   presents one, so two apps that hold different tokens are named in Settings → General and not
   taken for healthy. A shared secret rather than signed tokens: one operator sets both apps up, and
   a keypair per app is ceremony without a threat behind it.
4. **Whiskers caches studio config** (approved installations, the reviewer's settings) with a short
   TTL. A webhook must not block on a studio round trip per event. What a pause has to change at once,
   and what people decided and taught, the review itself asks afresh, so the next one has it.
5. **A list keeps to what its reader knows.** The browser parses a review's `status` strictly, and
   an open tab outlives a deploy, so one new status would empty its lists. `GET /v1/reviews` and
   `GET /v1/reviews/:id/pull-request` take the statuses to return (`?status=completed,superseded`);
   without it, `pending`, `running`, `completed` and `failed`. So does `GET /v1/repositories`, which
   names every repository ever reviewed with its newest review in one of them.
   `GET /v1/pull-requests` takes them for the review it calls `latest`; without it, any.

```
                    studio (source of truth)                whiskers (worker)
                 ┌──────────────────────────┐            ┌────────────────────┐
  human ────────▶│ identity, connections,   │──/v1/*────▶│ reviews, findings, │
                 │ rules, projects, triage, │◀─internal──│ issues, events,    │
                 │ keys, settings           │            │ logs, spans, jobs  │
                 └──────────────────────────┘            └────────────────────┘
                          studio-db                            whiskers-db
```

## studio-db

### Identity — exists

`user` `session` `account` `verification` `jwks` — better-auth owns these. `user.github_login`
is ours, and better-auth never reads it. It copies `name` and `image` from GitHub once, at the first
sign-in; the GitHub sync writes all three on every console load, so a rename shows.

better-auth's limiter counts per address and path, and starts over only after ten quiet seconds. A
team shares one address, and behind two proxies nobody has one and everybody shares a count, so
reading a session is not counted and a sign-in may be asked for as often as anything else
(`AUTH_RATE_LIMIT`). Only an answer that says there is no session signs a person out.

### GitHub connection

Keyed by installation: an org we can see but are not installed on has nothing to show.

**Who gets in.** Anyone with a GitHub account can sign in and anyone can install a public App, so
neither is access. Access is a membership in an installation a member of this instance **approved**.
The approved ids are one `setting` row, `github.approved_installations`, so one lock covers every
decision about them. `hasInstanceAccess` is the one check, behind sessions, API keys, the realtime
socket and the MCP server; a known caller without access gets a 403 whose body says
`reason: "no-instance-access"`, and `GET /api/me` answers `hasAccess`.

- *The first installation approves itself.* Until somebody connects GitHub there is no member to
  ask: whoever signs in gets in, and the oldest installation their sync brings is the approved one.
  A webhook that arrives before that is acted on too, but loses its place to the person who connects
  first. Every later installation waits in Settings → GitHub, where a member approves or ignores it.
- *The gate is at the write.* The sync drops what is not approved before it reaches `organization`,
  `organization_member` or `repository`, so what waits is never in those tables. An account whose
  approval was taken back keeps its rows there, without members: a read that does not start from a
  member asks `isApprovedInstallation`, as the default rules of a new project do. The worker asks
  `GET /api/internal/installation?id=` before it acts on a webhook or on a reaction (a yes is cached
  for a minute, a no never) and posts the ones studio does not know to `/api/internal/installations`;
  while studio is silent, its last clear answer stands. An install or a removal studio did not hear is a lost webhook,
  so GitHub is asked for it again.
- *A missing row means nobody decided yet*: everything connected counts, and the next sync writes the
  row with exactly that. This is how an instance from before approvals keeps everyone in.
- *The way back in after a lockout is the database*: once nobody belongs to an approved installation
  there is no member left to approve one. Look up the id in `installation_request`, run
  `update setting set value = value || '<id>'::jsonb where key = 'github.approved_installations'`
  and open the console. Deleting the row does not help: the next sync writes the same list again.
- *An approval can be taken back*, by someone who belongs to another approved installation, so nobody
  locks themselves out. Memberships go and the installation's alert rules are muted at once; memory,
  rules and destinations stay for the day it is approved again.
- *Every member sees everything* and may do the same things. Approval is the only line: no roles, no
  filtering per installation.

**`organization`**

| column | type | note |
| --- | --- | --- |
| `installation_id` | bigint PK | GitHub App installation |
| `account_id` | bigint | GitHub's id for the account; a login can change hands |
| `login` `name` `avatar_url` | text | |
| `account_type` | enum | `User` \| `Organization` |
| `synced_at` | timestamp | the last time GitHub listed it for somebody |
| `uninstalled_at` | timestamp null | set by the `installation` webhook when the App is removed there, cleared when a sync lists it or the account installs the App anew; only the settings page reads it |

**`organization_member`** — `(installation_id, user_id)` PK. Which signed-in users belong to
which approved installation. GitHub decides: on a personal account its
owner, in an organization whoever is a collaborator on one of the installed repositories (being
able to read a public one is not enough). Written by the sync on every console load and re-checked
within a day by a sweep, so an API key does not outlive its holder's access. When GitHub will not
answer for an installation, nothing about it changes. A repository row goes only when its
installation no longer holds it, never because one member cannot see it: a personal account's
owner sees them all, so their sync prunes at once, and an organization's wait for the sweep.

An installation outlives its last member, because memory, alert rules and destinations hang off
it. A reinstall gets a new `installation_id`: the next sync moves everything over from the old row
of the same `account_id`, its approval included. A row saved before the id was kept counts as the
same account when the login matches and the new installation holds one of its repositories.

**`installation_request`** — an installation nobody approved: `installation_id` PK, `account_id`,
`login`, `avatar_url`, `account_type`, `installed_by` (a GitHub login, from the `installation`
webhook), `is_ignored`, `created_at`. Written by a sync or a webhook that brings one, deleted when it
is approved or the App is uninstalled. An ignored one stays ignored for as long as the App stays
installed there; installing it again is a new installation, and asks again.

**`repository`**

| column | type | note |
| --- | --- | --- |
| `id` | bigint PK | GitHub repo id |
| `installation_id` | bigint | |
| `owner` `name` `language` `default_branch` | text | |
| `is_private` `is_watched` | boolean | `is_watched` gates reviewing |
| `is_agent_merge_allowed` | boolean | off by default; `merge_pr` asks it |
| `is_docs_only_skipped` `docs_paths` | boolean, text[] | a push that touches only these paths asks no model |
| `pushed_at` `synced_at` | timestamp | |

### Ingest identity

**`project`** — a human creates a DSN, so by the rule it belongs here. Today it lives in whiskers,
because ingest checks the key on every event.

| column | type | note |
| --- | --- | --- |
| `id` | text PK | DSN path segment |
| `name` | text | |
| `repository` | text null | `owner/name`; its errors, logs and spans show under that repository |
| `repository_linked_at` | timestamp null | when that link last changed; null while it is the one the project was created with |
| `public_key` | text null | legacy single key, copied into `project_key` by whiskers 0007; read by nothing |
| `created_at` | timestamp | |
| `last_event_at` `last_log_at` `last_span_at` | timestamp null | when each signal last arrived, written at most every 10 s per kind; null is never. The console's own test event does not count: it says nothing about the app |

**`project_key`** — a project's client keys; each enabled one is a DSN.

| column | type | note |
| --- | --- | --- |
| `id` | uuid PK | |
| `project_id` | text FK → project, cascade | |
| `public_key` | text unique | what SDKs send as `sentry_key`, OTLP exporters as `x-codewhiskers-key` or a bearer |
| `label` | text | `Default` for the migrated key |
| `is_enabled` | boolean | any enabled key ingests; a disabled one 401s |
| `created_at` `last_used_at` | timestamp | `last_used_at` written at most once a minute per key |

The last enabled key cannot be deleted (disabling it is allowed: that pauses ingest). Project ids
come from `project_id_seq` — Sentry SDKs need a numeric id, and a sequence never hands out a deleted
project's id again.

Deleting a project turns its keys off first, because events that keep coming in would hold its row in
turns, and on again if the deletion fails. Its keys, issues, events, logs and spans go with it, then
whiskers posts `POST /api/internal/projects/deleted` and studio drops the `triage_state` /
`triage_comment` / `triage_activity` rows under `project:<id>`, its firings and the alert rules that
watched nothing else (best effort: if studio is down they stay orphaned, harmless since the id is
never reused). A rule that also watches other projects only loses this one: an emptied list would
mean every project.

The console's `?scope=owner/name` reads reviews by repository and telemetry by every project linked
to it; `?scope=project:<id>` covers a project with no repository. `?org=<login>` is a whole
organization: its repositories and every project linked to one of them. A repository or a project
picked beside it is narrower and wins; a repository of another organization is dropped from the
address.

Ingest reads the project's keys from its own database on each envelope; no studio round trip.

### Rules

**`memory_note`** — what the reviewer knows about a codebase, in a sentence or three anyone can
read and edit (it replaced `review_rule` in studio 0016–0017; old rules became notes). Scoped
org → repo → folders: no `repository_id` means the whole installation, `paths` (globs) narrow it
to matching files. Notes apply as soon as they are written — by a person, or by whiskers through
`POST /api/internal/memory` — and humans audit them in `memory_activity`.

| column | type | note |
| --- | --- | --- |
| `id` | uuid PK | |
| `installation_id` | bigint | |
| `repository_id` | bigint? | null = every repository in the installation |
| `kind` | enum | `rule` (blocks) \| `preference` (suggestion) \| `dont_flag` \| `context` \| `lesson` |
| `body` | text | 3–600 chars, plain English |
| `paths` | text[] | globs; empty = every file |
| `source` | enum | `human` \| `review` \| `fix` \| `agent`, plus `source_url` (the PR, or the commit of a lesson) |
| `author_user_id` / `author_label` | text | a user, or a GitHub login / `whiskers` |
| `status` | enum | `active` \| `retired` |
| `uses`, `last_used_at` | | bumped when a review reads it (`POST /api/internal/memory/used`) |
| `search` | tsvector | generated from `body`, GIN-indexed |

Retrieval is Postgres full text, not a vector store: whiskers asks `GET /api/internal/memory?repo=&q=`
with the PR title and changed paths, filters by `paths` itself, and tells the reviewer what fits,
best match first, then narrowest scope. A path is a glob and also a name as it is spelled, so a note
on `app/[slug]/page.tsx` applies to that file. Every kind has room of its own, so none pushes out
another: 9k characters of rules, 6k of `dont_flag`, 2k of `context` and `preference`, 1.5k of
lessons, three a file at most. What applied but did not fit is kept in `review.memory_skipped`; the
rules and `dont_flag` notes among it are named on the review, its check and the merge brief, because
nobody checked the first and what the second silence may come back. A lesson about a file is one
note however often the bug returns: its text carries no sha, the commit is in `source_url`.

**`memory_activity`** — every change to a note with its `before`/`after` snapshot and actor, no
foreign key to the note so a deletion stays undoable. `POST /api/memory/activity/:id/undo` puts
the note back the way it was before that one change; a deleted one returns with its use count and
age, and only through the change that took it away. In the same way a retired one stays retired when
an older edit is taken back. An undo is recorded as a change of its own, so it can be undone too. The
route answers 409, with the reason, when the change was already taken back, the note was deleted since
or its repository is not connected any more. `PATCH` and `DELETE /api/memory/:id` answer with the
`activityId` of the change they made, null when a save changed nothing. All three say what became of
the findings the note came from (`findings: { status, count }`, null when they stayed), and the
console tells whoever changed it.

**`alert_rule`** — WHEN a trigger fires, IF the filters hold, THEN notify destinations.

| column | type | note |
| --- | --- | --- |
| `id` | uuid PK | |
| `installation_id` | bigint FK → organization | |
| `name` | text | |
| `triggers` | text[] | `new_issue` \| `issue_regressed` (these two combine) \| `issue_frequency` \| `error_rate` \| `review_failed` \| `blocking_review` \| `needs_human` \| `mergeable` |
| `project_ids` | text[] | empty = every project the installation owns (below); one newly named must be its own, or nobody's |
| `environment` `release` | text null | exact match on the event |
| `min_level` | text null | floor: `debug` < `info` < `warning` < `error` < `fatal` |
| `threshold` `window_minutes` | integer | rate triggers: N events within W minutes |
| `notify_all` `destination_ids` | boolean, uuid[] | every `integration` on the installation, or the chosen ones |
| `action_interval_minutes` | integer | 5/30/60/180/1440: at most once per subject per interval |
| `default_for` | text null | the project a default rule was created for; unique per installation |
| `state` | enum | `armed` \| `firing` (a rate condition holds) \| `muted` (by a person, or by a disconnect) \| `waiting` (nobody to tell yet) |
| `last_fired_at` `last_evaluated_at` | timestamp | `last_evaluated_at` is the worker's cursor |

**`alert_firing`** — a rule that fired: `rule_id` (cascade), `installation_id`, `trigger`,
`subject_kind` (`issue` \| `review` \| `project`) + `subject_ref`, `project_id`, `title`,
`text`, `url`, `status` (`delivered` \| `partial` \| `failed` \| `undelivered`: no destination,
or attempts still being made), `deliveries` jsonb (per destination: name, kind, delivered, error,
attempts, `pendingSince` while it is being sent), `created_at`. Kept 90 days. Throttled repeats are
not recorded.

How it runs. Whiskers reads `/api/internal/alert-rules` every minute: new issues and finished
reviews since the rule's cursor, per-issue and per-project event counts over the window, and posts
one `/fire` per subject; then `/alert-rules/evaluated` moves the cursors. A pass sends at most 20
per rule and the next one goes on from there, never more than 15 minutes back: past about 300 at
once the rest shows in the console only. An issue is new to a rule when its first event that passes
the filters arrives, so a bug known in staging still alerts the day production sees it. `new_issue`
and `issue_frequency` only look at unresolved issues; `error_rate` is project volume and counts them
all. `needs_human` and `mergeable` read `review.loop_verdict` and fire on the review that brought an
open pull request there, not on the pushes that repeat it. `review_failed` and `blocking_review`
fire once per push, however often it is read again. The pass reads reviews by when they finished, so
whatever moves the verdict of a finished one calls `alertOnRevisedReview`: the recompute after a
decision does. Studio throttles (`new_issue` and reviews are news once; everything else
once per subject per action interval, across the rule's triggers), records the firing, answers, and
delivers in the background: three attempts per destination on 429, 5xx, timeouts and connection
errors, honoring `Retry-After` up to a minute and spread out, so a storm does not meet the same rate
limit together again. What a restart cuts off is picked up a few minutes later by one of the
processes running then (`alert-deliveries` plugin), and `POST /api/alerts/firings/:id/resend` sends
a firing to whoever its rule tells today and has not got it. A firing that reached nobody still
counts for the throttle. The words are the error's own: cut to 200 and 2,000 characters, escaped for
Slack and Discord, and unable to mention anyone. Every write publishes the `alerts` realtime topic.
Regressions skip the loop: the ingest transition hook (`/api/internal/issues/transition`, which
carries title, level, environment and the project's repository) fires matching `issue_regressed`
rules at once. The timeline entry and those firings are one transaction: whiskers posts until studio
says yes, so a studio that goes away in between is told again and loses neither. The editor's
preview is `POST /api/alerts/preview` → whiskers `POST /internal/alerts/preview`: 7 days, the same
conditions (tumbling windows for rate triggers) and the same throttle, answered as what the rule
reads and where it would have fired, 28 buckets on one clock, plus the last three by name and the
busiest window of a rate rule.

**Scoping.** A rule with no project filter counts the projects its installation owns: a
project belongs to the installation whose account owns the project's linked repository
(`owner/name` → `owner` = `organization.login`, case-insensitive). A project with no linked
repository has no owner — its triage scope is instance-wide too — so it counts for every
installation. Reviews follow the installation's account; a project filter narrows them to those
projects' repositories.

**Defaults.** Creating a project (whiskers posts `/api/internal/projects/created`) gives the
owning installation (every installation when unlinked) "new or regressed issue in production →
all destinations, once per issue per 30 min". Linking a project to another repository posts the same
with `previousRepository`: the default rule moves to the new owner with its history, once that owner
is connected; rules people wrote stay. An installation gets the rules of the projects that were there
before it (whiskers lists them at `GET /internal/alerts/projects`) once it is in: with the sync that
connects the first one, with a member's approval for every later one. An account that was disconnected
and is approved again gets those of the projects made or linked to it while it was away, and takes
them over from whoever was told meanwhile; a rule somebody deleted stays deleted.
A rule on an installation with no destination is `waiting`, whoever wrote it and however often it is
edited: the first destination added arms it, and a default rule also arms when it moves to an owner
that has one. A minute's sweep arms any that still waits beside a destination, because the container
that took it was the older one of a deploy or went away in between. Only a mute ends the wait, and
unmuting there waits again. `/api/alerts` answers it as
`muted` with `isWaiting`, which a console from before the state can read; so does a row that was
saved muted back then and never touched since (`updated_at = created_at`). A disconnect mutes the
account's live rules like a person would, until someone turns them on; a default rule that leaves it
with its project waits like a new one instead.

**`saved_query`** — a view someone wants back: `user_id` (its owner), `name`, `section`
(`live-logs` \| `traces` \| `issues`), `params` jsonb, `is_shared`, `installation_id`. `params` is the
page's whole search, range, `scope` and `org` included, restored verbatim when opened; `tab`, `query` and
`service` are what views saved before `params` carried. A shared one opens for every member of its
installation, and only its owner renames, updates or deletes it. It follows its installation through a
reinstall. An owner who is no longer a member there, as after an uninstall, has to stop sharing it or
share it with another of theirs before anything else about it changes.

### Access

**`integration`** — an alert destination: `id`, `installation_id`, `kind`
(`slack` \| `discord` \| `webhook`), `name`, `url_encrypted` (the URL is a credential),
`url_host`, `last_delivered_at`, `last_error`. `PATCH /api/integrations/:id` renames it or points it
elsewhere (the URL is never read back, so leaving it out keeps it). Deleting one removes it from
every rule's `destination_ids`; a rule left with none stays, armed and telling nobody, and the
console says so.

**`api_key`** — `id`, `user_id`, `name`, `prefix` (shown in the UI), `hash` (never the key),
`scope` (`read`: GET /v1 through the forwarder and the MCP tools that only look; `loop`: also those
that act: replies, another review, context notes, and merges where `is_agent_merge_allowed` is on),
`last_used_at`, `revoked_at`. `/api/mcp` is a stateless MCP server on studio (keys only, never a
session; a body over 256 KB is refused unread, and anything but a `POST` gets the 405 that tells a
client there is no stream to open): memory tools read studio directly, review tools read
whiskers' `GET /v1/reviews/pr/:owner/:repo/:number` on the internal network, and `reply_to_finding`
goes through whiskers' `POST /internal/loop/reply`, which posts on the finding's thread as the App
with a hidden `whiskers-agent-reply` marker. An agent's word never settles a finding: a question is
answered on the thread, an objection is ruled on there (*Disputed* below), and the next review
lists either as pushback to re-check.

### Triage decisions

**`triage_state`** — the console's resolve / archive / approve / assign / snooze. Human decisions
*about* machine output, so they live on the human side and reference whiskers by id.

| column | type | note |
| --- | --- | --- |
| `id` | uuid PK | |
| `installation_id` | bigint null | null for a `project:` scope |
| `scope` | text | `owner/repo`, or `project:<id>` |
| `item_kind` | enum | `issue` \| `review` \| `log` \| `finding` |
| `item_ref` | text | the whiskers row id, for a finding `file:title`, which survives a re-review — no FK |
| `status` | enum | `open` \| `resolved` \| `archived` \| `snoozed` \| `dismissed` — issues use `open` / `resolved` / `archived`; an `approved` or `tracked` from before 5 October 2026 reads as `archived` |
| `assignee_user_id` | text | nullable |
| `snoozed_until` | timestamp | nullable; reviews and logs |
| `resolve_mode` | text | issues: `now` \| `next_release` |
| `archive_mode` `archive_value` | text | issues: `forever` \| `until` (ISO time) \| `events` \| `users` (count) |
| `mirrored_at` | timestamp | issues: when whiskers took the decision; null = not yet |
| `note` | text | why it was dismissed |
| `memory_note_id` | uuid | findings ignored on GitHub: the `dont_flag` note that came with it, no FK |
| `updated_by` `updated_at` | | |

Unique on `(scope, item_kind, item_ref)`. `GET /api/triage` answers with up to 2,000 decisions on
the repositories a person can see and as many on projects, each with whoever made it
(`decidedByName`; handing an item over changes neither that nor its date). What is still open and
assigned, snoozed or archived until a date comes on top, up to another 2,000: only old closed ones
are left out.

A finding ignored on GitHub arrives as one `POST /api/internal/findings/dismiss`, and studio keeps
the decision and its note in one transaction. From then on one stands while the other does: opening
the finding retires the note and dismissing it again restores it, while a note that is retired,
deleted or undone opens the finding, and whiskers corrects its checks. Both ways lock the decision
first and the note second. A reason given later takes the place of the first in the same note; one
that a person reworded in Memory stays as it is. GitHub may deliver an `ignore` days after it was
typed, so the message says when that was (`saidAt`): one that is older than the decision to bring the
finding back is refused with a 409, and the thread says so.

**`triage_activity`** — `id`, `scope`, `item_kind`, `item_ref`, `kind` (`resolved` \|
`unresolved` \| `archived` \| `regressed` \| `unarchived` \| `assigned` \| `commented`, and for a
review or a log pattern `done` \| `snoozed` \| `moved_back`), `actor_user_id` (null = whiskers),
`data` jsonb, `created_at`. The item's timeline, except for a finding, whose dismissal its review shows;
`triage_comment` keeps comment bodies, and `GET /api/triage/activity` merges the two.
`GET /api/triage/activity/recent` is the cross-item stream the console overview reads: the
newest entries on every repository the user is a member of plus every `project:` scope, scoped
exactly like `GET /api/triage`.

#### The issue lifecycle mirror

An issue is `unresolved`, `resolved` (now, or in the next release) or `archived` (forever, until a
time, or until N more events / distinct users). Studio decides; whiskers has to *act* on the
decision at ingest, where a studio round trip per event is not an option. So whiskers keeps a
mirror on `issue`, and the two sides talk both ways with `INTERNAL_TOKEN`:

```
 console ──POST /api/triage/issues/lifecycle (scope project:<id>)──▶ studio authorizes
                                                  │  write-through (bulk, ≤100 ids + projectId)
                                                  ▼
                                   whiskers POST /internal/issues/lifecycle → issue.status…
                                                  │  only that project's ids come back
                                                  ▼
                                   studio: triage_state + triage_activity for those ids
 SDK event ──▶ whiskers ingest: resolved + recurrence → unresolved (`regressed_at`)
                                archived + condition met → unresolved (`unarchived_at`)
                                  │
                                  ▼
               studio POST /api/internal/issues/transition → triage_state `open`,
                                system activity, realtime `issues` and `triage`
```

The transition is posted until studio answers, for two minutes, so a regression during a studio
deploy still alerts. Its timeline entry carries the id of the event that caused it: a repeat changes
nothing, and one that lands late leaves a newer decision alone.

Resolve-in-next-release records the issue's latest release, which the timeline names; an event
regresses it only when its release differs *and* first reached the project (`release.first_seen`)
after the resolve. A deploy sets that date, so a release that was out before the resolve is not the
next one, however late its first error comes. An issue whose events carry no release has no next one
to wait for: it is resolved now, and the toast and the timeline say so.

An undo sends what the decision held (`restore`: when it was resolved, the release it waits on, an
archive's target totals) and whiskers puts that back instead of deciding again now; a resolve the
sweep delivers late keeps the time it was made the same way. Whiskers updates only
`issue.project_id = projectId`, so an id from another project changes nothing on either side. A
write-through that fails cannot check the ids: studio records the whole selection under the
authorized scope with `mirrored_at` null, the response says `mirrored: false`, and a sweep every
thirty seconds pushes every unmirrored issue decision bound to its row's project (whiskers ignores
mismatches; the sweep also carried the decisions made before the mirror existed) and tells the open
consoles. One that whiskers refuses stays, and holds up no other. Until then the lists show such an
issue as it was.

### Instance settings

No billing tables. A self-hosted instance has an operator, not a customer.

**`setting`** — `key` PK, `value` jsonb, `updated_by`, `updated_at`. One row per knob, the things a
plan tier would have decided for you. Exists since migration 0012:

- `instance.name` — a missing row reads as "CodeWhiskers".
- `instance.limits` — how many reviews run at once, and how many days errors, and logs and traces,
  are kept. Null inherits the worker's `MAX_CONCURRENT_REVIEWS` (3), `ERROR_EVENT_RETENTION_DAYS`
  (90) and `TELEMETRY_RETENTION_DAYS` (7).
- `reviewer.settings` — provider, models, effort, turns, budget; null fields inherit the worker's env.
- `reviewer.credential.<NAME>` — one row per stored key, encrypted.
- `github.approved_installations` — who gets in (above).

The worker fetches the limits together with the reviewer settings. While studio does not answer it
holds to the last answer, and with none it deletes no telemetry: rows kept longer than the env says
would be gone for good. Its `GET /internal/reviewer` tells the console, for every value in force,
whether the console, an env variable (by name) or the default set it. Env-driven values (base URL,
release) stay read-only.

## whiskers-db

### Code review

**`pull_request`** (whiskers 0013) — GitHub's latest word on one pull request. `owner`, `repo`,
`number` (unique together), `repository_id`, `installation_id`, `title`, `author`, `state`
(`open` \| `merged` \| `closed`), `is_draft`, `base_ref`, `head_ref`, `head_sha`, `opened_at`,
`closed_at`, `merged_at`, `updated_at` (on GitHub's clock, so an older word that comes late changes
nothing; it ticks in seconds, so GitHub is asked when two webhooks of one second disagree),
`synced_at` (null while `state` is a guess: the row was made from old reviews, or GitHub does not
show the pull request). Reviews join it on `owner`, `repo` and `number`; a repository heard of under
a new name, by its `repository_id` or when GitHub answers for the old one, has the rows of both
tables renamed.
`GET /v1/pull-requests?state=open|merged|closed|all&repository=owner/name&owner=&q=&author=&cursor=&limit=`
lists them, the most recently active first and the open ones by `band` before that: each row with
`latest` (its newest review, with finding counts), `settled` (the newest one with a verdict),
`rounds` (the last five and their verdicts), `open` (what `settled` still holds against it, per
severity, without what the console dismissed), `raised` (how many critical and high findings there
were over all rounds, each once) and `pushes` (how many of its commits came up for review), beside
`total`, the `counts` per state, the open ones per band in `bands`, and the `nextCursor`. The `band`
is what an open pull request waits for: `needs_you` (blocked, handed to a person, or its review
failed), `in_loop` (findings left, a push waiting or being read, or a draft), `ready` (mergeable) or
`unread` (nothing has read its newest push, or only against another base branch, and nothing is about
to). Rows of `/v1/reviews` carry the pull request's `{ state, isDraft, closedAt, mergedAt }`.

**`review`** — one per review of a push. `id`, `owner`, `repo`, `pr_number`, `repository_id`,
`installation_id` (both null until GitHub names them, for reviews from before 0013),
`head_sha`, `head_ref` (the PR branch), `base_ref` (whiskers 0020: the branch it was compared with;
null before, which counts as any), `title`, `author`, `additions`, `deletions`, `status`
(`pending` \| `running` \| `completed` \| `failed` \| `superseded`), `heartbeat_at`, `verdict`
(`approve` \| `request_changes` \| `comment`), `summary` (starts `Partial review` when sections
were skipped), `unread_files` (whiskers 0013: the changed files no model read, whole or in part),
`remarks` (whiskers 0020: what else the reviewer did not know or look at, one sentence each: team
memory the console did not give, sections of the conventions, the description or the conversation
that did not fit; the review, its check and the console print them),
`model`, `verify_model` (the checker, when it is another model), `diff_scope` (what was read: `full`
\| `delta` \| `docs`, a push that only changed documentation and asked no model; null on reviews
before whiskers 0008; until a review finishes, `full` says that the whole diff was asked for),
`delta_from` (the last reviewed sha a delta read from), token counts, `turns` (agents only),
`cost_usd` (null: the provider named no price, which is not the same as free), `created_at` (when it
was asked for), `started_at` (whiskers 0018: when it left the queue; null while it waits and on
reviews from before), `completed_at`. `GET /v1/reviews/:id/pull-request` returns the newest 100
reviews of that PR with their findings, the `total`, and the pull request itself with its `band` as
`pull` (null for one from before its table).
The fix loop (whiskers 0011): `round` (one more than the PR's last completed round; a push that
left nothing to read repeats it, and so does every further review of the same commit, whoever asked
for it), `loop_verdict` (`mergeable` \| `needs_changes` \| `blocked` \| `needs_human`; on a
`running` row it says that the round is stored and only has to be told),
`fixed_since_last_round` and `withdrawn_since_last_round` (finding ids, the second whiskers 0020),
`memory_applied` (jsonb, whiskers 0012: the team notes the
review was given, for the merge brief) and `memory_skipped` (jsonb, whiskers 0013: those that
applied but did not fit). Older reviews have none of these; the contract derives round and verdict.

**The life of a review.** The `review` table is the queue. A webhook is answered once its push is in
it, any worker may start what waits there, and a push survives the process that heard of it. Only the
newest head of an open pull request gets in, and only once, unless somebody asks for it again.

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
