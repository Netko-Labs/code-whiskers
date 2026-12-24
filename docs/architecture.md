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

1. **No foreign keys across databases.** Whiskers stores `installation_id`,
   `repository_id` and `project_id` as plain values. Referential integrity across a
   network boundary is a lie; whiskers rows referencing a deleted studio row are
   reaped by a job, not by a constraint.
2. **Neither app opens the other's connection.** Studio reads whiskers through
   `/v1/*`. Whiskers reads studio through `/api/internal/*`, and announces what changed
   through `POST /api/internal/events` — a refetch hint, never the data. Studio pushes it to
   open consoles over `/realtime`; the browser then reads through `/v1` as before. The one
   exception to "whiskers only reads" is the **issue lifecycle mirror** below.
3. **Auth differs by direction.** Studio→whiskers is the existing JWT/JWKS handshake:
   studio mints at `GET /api/auth/token`, whiskers verifies against `/api/auth/jwks`
   with `jose`, no shared secret. Whiskers→studio is a shared `INTERNAL_TOKEN`,
   compared in constant time — whiskers has no keypair studio could verify against,
   and minting one for a single-operator tool is ceremony without a threat behind it.
   An unset token leaves `/api/internal/*` closed rather than open. Studio's server-side
   writes into whiskers (`/internal/*`, never forwarded publicly) present the same token.
4. **Whiskers caches studio config** (watched repos, memory notes, project keys) with a
   short TTL. A webhook must not block on a studio round trip per event.
5. **A list keeps to what its reader knows.** The browser parses a review's `status` strictly, and
   an open tab outlives a deploy, so one new status would empty its lists. `GET /v1/reviews` and
   `GET /v1/reviews/:id/pull-request` take the statuses to return (`?status=completed,superseded`);
   without it, `pending`, `running`, `completed` and `failed`.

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
is ours: the GitHub sync writes it so Members can show handles; better-auth never reads it.

### GitHub connection

Keyed by installation: an org we can see but are not installed on has nothing to show.

**`organization`**

| column | type | note |
| --- | --- | --- |
| `installation_id` | bigint PK | GitHub App installation |
| `account_id` | bigint | GitHub's id for the account; a login can change hands |
| `login` `name` `avatar_url` | text | |
| `account_type` | enum | `User` \| `Organization` |
| `synced_at` | timestamp | |

**`organization_member`** — `(installation_id, user_id)` PK. Which signed-in users see
which installation, and with it the whole instance. GitHub decides: on a personal account its
owner, in an organization whoever is a collaborator on one of the installed repositories (being
able to read a public one is not enough). Written by the sync on every console load and re-checked
within a day by a sweep, so an API key does not outlive its holder's access. When GitHub will not
answer for an installation, nothing about it changes. A repository row goes only when its
installation no longer holds it, never because one member cannot see it: a personal account's
owner sees them all, so their sync prunes at once, and an organization's wait for the sweep.

An installation outlives its last member, because memory, alert rules and destinations hang off
it. A reinstall gets a new `installation_id`: the next sync moves everything over from the old row
of the same `account_id`. A row saved before the id was kept counts as the same account when the
login matches and the new installation holds one of its repositories.

**`repository`**

| column | type | note |
| --- | --- | --- |
| `id` | bigint PK | GitHub repo id |
| `installation_id` | bigint | |
| `owner` `name` `language` `default_branch` | text | |
| `is_private` `is_watched` | boolean | `is_watched` gates reviewing |
| `pushed_at` `synced_at` | timestamp | |

### Ingest identity

**`project`** — moved out of whiskers. A human creates a DSN; whiskers only validates it.

| column | type | note |
| --- | --- | --- |
| `id` | text PK | DSN path segment |
| `installation_id` | bigint | |
| `name` | text | |
| `repository` | text null | `owner/name`; its errors, logs and spans show under that repository |
| `public_key` | text null | legacy single key, copied into `project_key` by whiskers 0007; read by nothing |
| `created_at` | timestamp | |

**`project_key`** — a project's client keys; each enabled one is a DSN.

| column | type | note |
| --- | --- | --- |
| `id` | uuid PK | |
| `project_id` | text FK → project, cascade | |
| `public_key` | text unique | what SDKs send as `sentry_key`, OTLP as a bearer |
| `label` | text | `Default` for the migrated key |
| `is_enabled` | boolean | any enabled key ingests; a disabled one 401s |
| `created_at` `last_used_at` | timestamp | `last_used_at` written at most once a minute per key |

The last enabled key cannot be deleted (disabling it is allowed: that pauses ingest). Project ids
come from `project_id_seq` — Sentry SDKs need a numeric id, and a sequence never hands out a deleted
project's id again. Deleting a project cascades its keys, issues, events, logs and spans in
whiskers, then whiskers posts `POST /api/internal/projects/deleted` and studio drops the
`triage_state` / `triage_comment` / `triage_activity` rows under `project:<id>` (best effort: if
studio is down they stay orphaned, harmless since the id is never reused). Project-scoped alert
rules are left for a human to remove.

Today the tables live in whiskers (ingest checks the key on every event). The console's
`?scope=owner/name` reads reviews by repository and telemetry by every project linked to it;
`?scope=project:<id>` covers a project with no repository.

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
| `source` | enum | `human` \| `review` \| `fix` \| `agent`, plus `source_url` (the PR) |
| `author_user_id` / `author_label` | text | a user, or a GitHub login / `whiskers` |
| `status` | enum | `active` \| `retired` |
| `uses`, `last_used_at` | | bumped when a review reads it (`POST /api/internal/memory/used`) |
| `search` | tsvector | generated from `body`, GIN-indexed |

Retrieval is Postgres full text, not a vector store: whiskers asks `GET /api/internal/memory?repo=&q=`
with the PR title and changed paths, filters by `paths` itself, always includes every `rule`
(own 1.6k budget), and fills a 2k budget with the rest by rank, narrowest scope first.

**`memory_activity`** — every change to a note with its `before`/`after` snapshot and actor, no
foreign key to the note so a deletion stays undoable. `POST /api/memory/activity/:id/undo` puts
the note back the way it was before that one change.

**`alert_rule`** — WHEN a trigger fires, IF the filters hold, THEN notify destinations.

| column | type | note |
| --- | --- | --- |
| `id` | uuid PK | |
| `installation_id` | bigint FK → organization | |
| `name` | text | |
| `triggers` | text[] | `new_issue` \| `issue_regressed` (these two combine) \| `issue_frequency` \| `error_rate` \| `review_failed` \| `blocking_review` |
| `project_ids` | text[] | empty = every project the installation owns (below) |
| `environment` `release` | text null | exact match on the event |
| `min_level` | text null | floor: `debug` < `info` < `warning` < `error` < `fatal` |
| `threshold` `window_minutes` | integer | rate triggers: N events within W minutes |
| `notify_all` `destination_ids` | boolean, uuid[] | every `integration` on the installation, or the chosen ones |
| `action_interval_minutes` | integer | 5/30/60/180/1440: at most once per subject per interval |
| `default_for` | text null | the project a default rule was created for; unique per installation |
| `state` | enum | `armed` \| `firing` (a rate condition holds) \| `muted` |
| `last_fired_at` `last_evaluated_at` | timestamp | `last_evaluated_at` is the worker's cursor |

**`alert_firing`** — one delivery attempt: `rule_id` (cascade), `installation_id`, `trigger`,
`subject_kind` (`issue` \| `review` \| `project`) + `subject_ref`, `project_id`, `title`,
`text`, `url`, `status` (`delivered` \| `partial` \| `failed` \| `undelivered`),
`deliveries` jsonb (per destination: name, kind, delivered, error), `created_at`. Kept 90 days.
Throttled repeats are not recorded.

How it runs. Whiskers reads `/api/internal/alert-rules` every minute: new issues and finished
reviews since the rule's cursor, per-issue and per-project event counts over the window, and
posts one `/fire` per subject; then `/alert-rules/evaluated` moves the cursors. Studio throttles
(`new_issue` and reviews are news once; everything else once per subject per action interval,
across the rule's triggers), delivers, records the firing and publishes the `alerts` realtime
topic. Regressions skip the loop: the ingest transition hook (`/api/internal/issues/transition`,
which now carries title, level, environment and the project's repository) fires matching
`issue_regressed` rules at once. The editor's "would have fired N times" line is
`POST /api/alerts/preview` → whiskers `POST /internal/alerts/preview` (7 days, tumbling windows
for rate triggers).

**Scoping.** A rule with no project filter counts the projects its installation owns: a
project belongs to the installation whose account owns the project's linked repository
(`owner/name` → `owner` = `organization.login`, case-insensitive). A project with no linked
repository has no owner — its triage scope is instance-wide too — so it counts for every
installation. Reviews follow the installation's account; a project filter narrows them to those
projects' repositories.

**Defaults.** Creating a project (whiskers posts `/api/internal/projects/created`) gives the
owning installation (every installation when unlinked) "new or regressed issue in production →
all destinations, once per issue per 30 min". A rule saved without a destination on its
installation starts muted; the first destination added arms every rule still untouched since
(`updated_at = created_at`).

**`saved_query`** — `id`, `installation_id`, `name`, `surface`
(`logs` \| `traces` \| `issues`), `query`, `shared_with` jsonb, `created_by`,
`last_run_at`. An alert rule may reference one. As built: `user_id`, `name`, `section`
(`live-logs` \| `traces` \| `issues`), `tab`, `query`, `service`, and `params` jsonb — the
whole explorer search (levels, attributes, range), restored verbatim when opened.

### Access

**`integration`** — an alert destination: `id`, `installation_id`, `kind`
(`slack` \| `discord` \| `webhook`), `name`, `url_encrypted` (the URL is a credential),
`url_host`, `last_delivered_at`, `last_error`. Deleting one removes it from every rule's
`destination_ids`.

**`api_key`** — `id`, `user_id`, `name`, `prefix` (shown in the UI), `hash` (never the key),
`scope` (`read`: GET /v1 through the forwarder; `loop`: also `/api/mcp` replies and context notes),
`last_used_at`, `revoked_at`. `/api/mcp` is a stateless MCP server on studio (keys only, never a
session): memory tools read studio directly, review tools read whiskers'
`GET /v1/reviews/pr/:owner/:repo/:number` on the internal network, and `reply_to_finding` goes
through whiskers' `POST /internal/loop/reply`, which posts on the finding's thread as the App with
a hidden `whiskers-agent-reply` marker. Bot-authored replies never settle a finding; the next
review lists them as pushback to re-check.

### Triage decisions

**`triage_state`** — the console's resolve / archive / approve / assign / snooze. Human decisions
*about* machine output, so they live on the human side and reference whiskers by id.

| column | type | note |
| --- | --- | --- |
| `id` | uuid PK | |
| `installation_id` | bigint | |
| `item_kind` | enum | `issue` \| `review` \| `log` |
| `item_ref` | text | the whiskers row id — no FK |
| `status` | enum | `open` \| `resolved` \| `archived` \| `snoozed` \| `tracked` \| `approved` \| `dismissed` — issues use `open` / `resolved` / `archived` |
| `assignee_user_id` | text | nullable |
| `snoozed_until` | timestamp | nullable; reviews and logs |
| `resolve_mode` | text | issues: `now` \| `next_release` |
| `archive_mode` `archive_value` | text | issues: `forever` \| `until` (ISO time) \| `events` \| `users` (count) |
| `mirrored_at` | timestamp | issues: when whiskers took the decision; null = not yet |
| `note` | text | why it was dismissed |
| `updated_by` `updated_at` | | |

Unique on `(scope, item_kind, item_ref)`.

**`triage_activity`** — `id`, `scope`, `item_kind`, `item_ref`, `kind` (`resolved` \|
`unresolved` \| `archived` \| `regressed` \| `unarchived` \| `assigned` \| `commented`),
`actor_user_id` (null = whiskers), `data` jsonb, `created_at`. The item's timeline;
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
                                archived + condition met → unresolved
                                  │
                                  ▼
               studio POST /api/internal/issues/transition → triage_state `open`,
                                system activity, realtime `issues`
```

Resolve-in-next-release records the issue's latest release; an event regresses it only when its
release differs *and* first reached the project after the resolve. Whiskers updates only
`issue.project_id = projectId`, so an id from another project changes nothing on either side. A
write-through that fails cannot check the ids: studio records the whole selection under the
authorized scope with `mirrored_at` null, the response says `mirrored: false`, and a sweep every
five minutes pushes every unmirrored issue decision bound to its row's project (whiskers ignores
mismatches; the sweep also carried the decisions made before the mirror existed).

### Instance settings

No billing tables. A self-hosted instance has an operator, not a customer.

**`setting`** — `key` PK, `value` jsonb, `updated_by`, `updated_at`. One row per knob:
raw log retention days, rollup retention days, ingest rate cap, review concurrency,
default review model. These are the things a plan tier would have decided for you.
Exists since migration 0012. Knobs: `instance.name` (Settings → General; a missing row reads as
"CodeWhiskers"), `reviewer.settings` (provider, models, effort, limits; null fields inherit the
worker's env) and one `reviewer.credential.<NAME>` row per stored key, encrypted. Env-driven values
(base URL, release) stay read-only.

**`usage_rollup`** — `(meter, period_start)` PK, `meter`
(`events` \| `log_lines` \| `spans` \| `reviews`), `count`, `bytes`, `updated_at`.

**Decision: whiskers pushes rollups into studio.** Not for billing — so the operator can
see ingest volume against their configured retention and disk, and so that view still
works when the worker is wedged. Cost is one row per meter per period. Whiskers keeps
raw counts locally and pushes on a schedule.

## whiskers-db

### Code review

**`review`** — one per reviewed push. `id`, `installation_id`, `repository_id`, `pr_number`,
`head_sha`, `head_ref` (the PR branch), `title`, `author`, `additions`, `deletions`, `status`
(`pending` \| `running` \| `completed` \| `failed`), `verdict`
(`approve` \| `request_changes` \| `comment`), `summary` (starts `Partial review` when sections
were skipped), `model`, `diff_scope` (`full` \| `delta`; null on reviews before whiskers 0008),
`delta_from` (the last reviewed sha a delta read from), token counts, `created_at`,
`completed_at`. `GET /v1/reviews/:id/pull-request` returns every push of that PR with its findings.
The fix loop (whiskers 0011): `round` (1 + completed reviews of the PR before it, set when the
review starts), `loop_verdict` (`mergeable` \| `needs_changes` \| `blocked` \| `needs_human`),
`fixed_since_last_round` (finding ids), `memory_applied` (jsonb, whiskers 0012: the team notes the
review was given, for the merge brief). Null on older reviews; the contract derives them.

**`finding`** — `id`, `review_id` (FK, same DB), `file`, `line`, `severity`, `category`,
`title`, `body`, `suggestion`, `fingerprint` (`wf_` + 6 hex, stable across rounds), `done_when`,
`evidence`, `since_round`, `thread_url` (the inline comment on GitHub), `created_at`. A review's
findings are every finding open at its head: fresh, repeated, and blockers carried from earlier
rounds that the delta did not see.

**The fix loop.** A coding agent pushes, whiskers reviews, the agent reads the verdict and pushes
again until the PR is `mergeable`; a human merges. The bot never pushes; the PR's threads stay the
record.

- *Finding ids.* A new finding's id hashes `owner/repo#pr`, file and title. The inline comment
  carries it in a hidden `<!-- whiskers-finding wf_… round=N -->` marker, so the next round reads
  it back from the thread; a finding settle matches to a thread (or, without one, to a row of the
  last review) inherits its id and `since_round`. Two findings never share an id in one round.
- *Verdict.* Over every open finding: any `critical` → `blocked`; any `high` → `needs_changes`; a
  review that skipped sections → `needs_changes`; else `mergeable`. A team rule marked `blocker`
  makes its violation `high` (the rule a finding came from is not tracked yet), so it asks for
  changes rather than blocking. A repeat the model now rates lower keeps the severity of its open
  blocking thread. `needs_human` replaces any non-mergeable verdict at round 5, or when two pushes
  in a row leave the same blockers (every open blocker raised by round N-2). Ending at
  `mergeable` or `needs_human` upserts the merge brief comment (`GET /v1/reviews/pr/:owner/:repo/:number/brief`);
  a fixed high/critical blocker becomes a `lesson` note. `GET /internal/loop/readiness?pr=` adds CI
  on the current head; studio's `merge_readiness` combines it with `repository.is_agent_merge_allowed`.
  `mergeable` is exactly when the GitHub review approves.
- *Fixed.* An unanswered blocking thread is fixed when a complete delta review touched its file,
  GitHub marks it outdated, and nothing raised this round matches it. Whiskers replies
  `Fixed in <sha7>.` and resolves the thread (GraphQL `resolveReviewThread`, the App's pull
  requests write permission); a failure is logged and the thread stays open. A thread closed that
  way settles nothing: raised again, the finding is fresh and keeps its id.
- *Contract.* The check run's title leads with the verdict and round, `failure` unless
  `mergeable`; `output.text` holds the contract as fenced JSON. `GET /v1/reviews/pr/:owner/:repo/:number`
  returns the same for the latest completed review (404 when there is none):
  `{ pr, head, round, verdict, blockers[], suggestions[], fixed_since_last_round[] }`, each
  finding `{ id, since_round, file, line, severity, title, done_when, evidence, thread }`.
  Schema: `ReviewContractSchema` in `whiskers-domain`; builder: `getPullRequestContract`.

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
transient one (rate limit, overload) goes to the review-level retry, honouring a reset within 15
minutes; a permanent one (dead token, unknown model) fails the review with its message. `model`
records the provider's model; an agent's cost and turns are logged, not stored. The agent plumbing
(`providers/agent`: checkout, env from names, path guard, JSON schema) is harness-agnostic, so
another agent SDK plugs in beside `claude`. The harness runs in the worker process: the bot is
read-only, so its boundary is the tool layer — `Read`/`Grep`/`Glob` behind the path guard, no
network tool, no setting sources — plus an env that never holds the worker's own secrets.

### Errors

**`issue`** — `id`, `project_id`, `fingerprint`, `title`, `level`, `culprit`, `event_count`,
`user_count`, `first_seen`, `last_seen`, `last_release`. Unique on
`(project_id, fingerprint)`. The lifecycle columns — `status` (`unresolved` \| `resolved` \|
`archived`), `resolved_in_release`, `resolved_at`, `archived_until`, `archive_until_events`,
`archive_until_users` (target totals), `regressed_at` — are a **mirror** of studio's
`triage_state`, never decided here except by a recurrence. Badges (`new`, `regressed`,
`spiking`) are derived per read, never stored.

`GET /v1/overview?range=24h|7d|30d&projectId=…&repository=…` buckets events (`received_at`), new
issues (`first_seen`), regressions (`regressed_at`) and reviews (`created_at`, failed apart)
over the range — hourly, six-hourly or daily, aligned to the step — plus the unresolved count
now. `projectId` scopes the error side, `repository` the reviews; a project scope without a
repository counts no reviews. Nothing is stored for it: it is a handful of grouped scans.

**`event`** — partitioned by `received_at`. `id`, `issue_id`, `project_id`, `event_id`,
`level`, `message`, `environment`, `release`, `user_key` (sha256 of the SDK's user id, else
email, else IP — counts people without holding who they are), `payload` jsonb, `received_at`.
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
its in-app frames.

**`regression`** — `id`, `issue_id`, `resolved_at`, `reopened_at`, `suspect_sha`,
`suspect_pr`. Written when an issue fires after a `triage_state` resolve.

### Telemetry

**`log_line`** — partitioned daily. `ts`, `project_id`, `level`, `service`, `message`,
`trace_id`, `attributes` jsonb.

**`span`** — partitioned daily. `trace_id`, `span_id`, `parent_span_id`, `project_id`,
`service`, `name`, `duration_ms`, `status`, `ts`, `attributes` jsonb, `events` jsonb (OTLP
span events, capped at 32; the status message lands in `otel.status_description`).

**`service`** — rollup. `(project_id, name)` PK, `p95_ms`, `throughput_per_day`,
`error_rate`, `version`, `owner_team`, `last_seen`.

### Work

**`job`** — `id`, `kind` (`review` \| `fix` \| `sync` \| `rollup` \| `reap`), `ref`,
`status`, `attempts`, `scheduled_at`, `started_at`, `finished_at`, `error`.

## Telemetry at volume, on Postgres

The design's own numbers: **1.2M events/day** and **18.4M log lines/day**. At ~200 bytes
a row that is ~3.7 GB/day of raw logs. Postgres handles this — but only if the hot path
never scans raw data and the indexes stay small.

Self-hosting makes this a hard constraint rather than a cost optimisation: the operator
installing this has one box and one Postgres, and every extra service is a reason not to
install. Everything below stays inside the database they already run.

**Four rules, all vanilla Postgres:**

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
| Pull requests | `repository` | `review` `finding` |
| Repositories | `repository` `organization` | review counts |
| Codebase map | `repository` ownership | `finding` `span` risk |
| Memory | `memory_note` `memory_activity` | reads per review |
| Issues / Regressions | `triage_state` | `issue` `event` `regression` |
| Releases | — | `release` `deploy` `release_commit` |
| Alert rules | `alert_rule` | evaluation in `job` |
| Live logs / Traces / Services | `saved_query` | `log_line` `span` `service` |
| Saved queries | `saved_query` | — |
| Members | `user` `organization_member` | — |
| Integrations | `integration` | — |
| API keys | `api_key` | — |
| Instance | `setting` `usage_rollup` | raw counts, pushed |

## Migration path from today

0. ~~Drop the billing and quota surfaces from the console.~~ Done: `Billing` deleted,
   `Usage & quota` is now `Instance`. Sixteen sections, and the numbers on it are disk,
   retention, ingest rate and queue depth — still fixtures until `setting` and `usage_rollup`
   exist.
1. `project` moves studio-ward; whiskers keeps a cached copy for ingest.
2. ~~`issue.status` drops in favour of `triage_state`.~~ Superseded: `triage_state` decides,
   and `issue.status` became its mirror (whiskers 0006, studio 0011) so ingest can reopen.
3. Whiskers gains `installation_id` and `repository_id` on `review`.
4. ~~Studio gains the GitHub, rules, access and triage tables.~~ Done (migrations 0003–0010):
   `organization`, `organization_member`, `repository`, `triage_state`, `triage_comment`,
   `review_rule`, `api_key`, `integration`, `alert_rule`, `saved_query`. No commercial tables —
   this is a self-hosted tool.
5. ~~`/api/internal/*` appears on studio.~~ Done: `GET /api/internal/suppressions?scope=`
   returns what a human dismissed, resolved or snoozed; whiskers caches it for 60s and
   feeds it into the review preamble. An unreachable studio degrades to "nothing
   suppressed" rather than failing the review. Newest 200 only; past that studio sets
   `x-suppressions-truncated: true` and whiskers logs it. `POST /api/triage` only
   writes under an `owner/repo` scope the caller is a member of. Since then:
   `/api/internal/memory` (+ `/used`), `/api/internal/repository` (is it watched?),
   `/api/internal/alert-rules`, `/api/internal/alert-rules/:id/fire|quiet`,
   `/api/internal/alert-rules/evaluated` and `/api/internal/projects/created` — whiskers
   evaluates alert conditions every minute and studio delivers them (see `alert_rule`).
6. Telemetry landed on Postgres as planned: `log_line` and `span` in whiskers (migration 0002),
   BRIN on time, deleted by age after `TELEMETRY_RETENTION_DAYS` (default 7) by an hourly
   pass. Ingest is OTLP/HTTP JSON at `/otlp/v1/logs|traces`, authenticated by the project's
   public key. No partitioning or rollups yet; that is the next step if volume asks for it.
   Reads live in `routes/telemetry.ts`: `/v1/logs` (window, levels, text, trace id,
   `attrs` key:value), `/v1/logs/volume` (lines per bucket and level band),
   `/v1/log-patterns`, `/v1/traces` (+ `/:traceId`, `/:traceId/context` for its log count
   and error events), `/v1/services` and `/v1/services/stats` (request rate, errors,
   p50/p95 per bucket; a request is a server span or a trace root). All aggregate raw rows
   inside the asked window; they are the queries a rollup would replace.
