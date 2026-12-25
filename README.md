# CodeWhiskers

Code review, error tracking and logs for teams who'd rather ship. A GitHub App reviews every pull
request with an LLM of your choice (your key for OpenRouter, Vercel AI Gateway, OpenAI or Anthropic),
a Sentry-compatible endpoint ingests production errors, and a small read API exposes the results.
Brand and voice live in [`docs/brand.md`](docs/brand.md).

## Topology

Two apps, one public host. **Studio** is the TanStack Start frontend plus the identity provider
(better-auth, GitHub sign-in). It owns `https://whiskers.netko.dev` and hands webhooks and ingest to
the worker byte-for-byte, so GitHub's HMAC and Sentry's DSN checks still run where the secrets live.
**Whiskers** is a headless Bun/Elysia worker with no public host in production. Between themselves
the two present one shared secret, `INTERNAL_TOKEN`.

```mermaid
flowchart LR
  GH[GitHub App] -->|/webhooks/github| S[studio · whiskers.netko.dev]
  SDK[Sentry SDK] -->|/api/:project/envelope| S
  U[browser] -->|/sign-in · /api/auth| S
  S -->|WHISKERS_URL · internal DNS · INTERNAL_TOKEN| W[whiskers worker :3002]
  W --> OR[OpenRouter]
  W --> DBW[(whiskers db)]
  S --> DBS[(studio db)]
  W -->|/api/internal · INTERNAL_TOKEN| S
```

| | studio | whiskers |
| --- | --- | --- |
| Packages | `packages/studio/{domain,repository,service,api}`, `packages/configs/studio-config` | `packages/whiskers/{domain,repository,service,api}`, `packages/configs/whiskers-config` |
| Routes | `/sign-in`, `/console`, `/api/*` (its own, `/api/mcp` among them), `/realtime`; forwards `/webhooks/*`, `/api/:projectId/envelope\|store\|deploys`, `/otlp/*`, `/v1/*` | `/webhooks/github`, `/api/:projectId/envelope\|store\|deploys`, `/otlp/v1/*`, `/v1/*` and `/internal/*` (both for studio only), `/health` |
| Database | what people create or decide: accounts, access, triage, memory, alert rules, keys, settings | what machines produce: pull requests, reviews, projects, issues, events, releases, logs, spans |
| Dev URL | `https://studio.localhost` | `https://whiskers.localhost` |

Shared: `packages/shared/{cli,logger,observability,test-db,ui,typescript-config}`. The ensō mouse
mark and expressions ship from `@code-whiskers/ui/brand`.

## Run it

You need [Bun](https://bun.sh) 1.4 and Docker.

```bash
bun install
cp apps/studio/sample.env apps/studio/.env
cp apps/whiskers/sample.env apps/whiskers/.env

bun run repo dev --app whiskers   # https://whiskers.localhost
bun run repo dev --app studio     # https://studio.localhost, in a second terminal
```

`dev` starts the app's Postgres, applies its migrations and runs the server. With a Postgres of your
own, point `DATABASE_URL` at it, and in those two commands replace `dev` with `db:migrate`, then
with `serve`.

People sign in with GitHub, so [create a GitHub App](docs/github-app.md), put its values in the two
`.env` files and restart. Reviewer keys go in the console: Settings → General.

Both samples carry the same development `INTERNAL_TOKEN`. The two apps use it to call each other;
where it is missing or differs, the console and coding agents read nothing from the worker, and
reviewer settings, alerts, memory and live updates stay off. Production refuses the sample value.

Dev servers run through [portless](https://github.com/vercel-labs/portless), which asks for your
password the first time, to trust its certificate and take port 443. `PORTLESS=0` runs them on
`localhost:3000` and `:3002` instead; then set `BASE_URL` and `WHISKERS_URL` in studio's `.env` and
`WEB_BASE_URL` in whiskers' to those addresses.

## Who gets in

Signing in takes a GitHub account; getting in takes an installation of the App that a member approved.
The first installation on a fresh instance approves itself. Every later one waits in Settings →
GitHub until a member approves or ignores it: until then nothing of it is reviewed and its people
get a page that says how to ask. Every member sees everything on the instance and may do the same
things. GitHub is asked again on every console load and once a day, so whoever leaves the
organization loses access, API keys included. If nobody is left who belongs to an approved account,
one statement on studio's database lets another one in: see *Who gets in* in `docs/architecture.md`.

## Reviews

Create a GitHub App and install it on the organization: [`docs/github-app.md`](docs/github-app.md)
has its permissions, events and URLs. On every PR the worker chunks the diff (generated, vendored
and binary files skipped), reviews the chunks with the configured provider and posts a review plus a
check run. Every provider gets the same preamble (team memory, conventions, live errors in the
changed files from this instance's own error tracking, description, file list, delta note, PR
history) and its findings go through the same grounding, settling and verdict.
Each review keeps its tokens, an agent's turns and its cost where the provider names one (`openai`
does not): the review page shows them, Settings → General adds up the last seven days.

Settings → General → **AI reviewer** picks the provider, models and limits, and **Keys** under it
stores the keys — encrypted with studio's `ENCRYPTION_KEY`, never shown again, and sent only
to the worker over `/api/internal/reviewer` (cached a minute; Test and the page itself read fresh).
A field left empty falls back to the worker's env (`REVIEW_PROVIDER`, `REVIEW_MODEL`,
`REVIEW_VERIFY_MODEL`, `MENTION_PROVIDER`, `MENTION_MODEL`, `REVIEW_AGENT_*`, the key names below),
then the default. Under every field the page says which of the three its value came from.
Model fields search [models.dev](https://models.dev) for the provider (studio fetches it at most
every 6 hours and keeps tool-capable models only), showing context, price per million tokens and
any dearer context tier; any id still saves.

| provider | how it reviews | key | default model |
| --- | --- | --- | --- |
| `openrouter` (default) | one structured call per 14k-char chunk, 6 in parallel, medium reasoning | `OPENROUTER_API_KEY` | `openai/gpt-6-luna` |
| `ai-gateway` | the same, through Vercel AI Gateway | `AI_GATEWAY_API_KEY` | `openai/gpt-6-luna` |
| `openai` | the same, straight to OpenAI | `OPENAI_API_KEY` | `gpt-6-luna` |
| `claude` | Claude Agent SDK over a read-only checkout of the PR head, 60k-char chunks, 2 in parallel | `ANTHROPIC_API_KEY` | `claude-sonnet-5-6` |

Single-shot chunks get three jittered attempts (a timeout splits the chunk) before they are skipped;
malformed JSON is repaired and missing fields default. A file longer than a chunk is read in parts,
eight at most. What nobody read — the rest of a longer file, one GitHub sends no patch for, a skipped
chunk — is named in the review, and such a review never approves. The next review reads a skipped
chunk again; a file that is too long waits for a person. Mentions, fix replies and, without a Claude
checker, the check of a finding a coding agent disputes go through the **Mention provider**
(`MENTION_PROVIDER`, default `openrouter`; any of the four, `claude` as a plain Messages API call with
`ANTHROPIC_API_KEY`) and the **Mention model**, else the review model while both use the same provider,
else `MENTION_MODEL` (`OPENROUTER_MODEL` still works on OpenRouter), else that provider's default.

The `claude` agent may open files in the checkout to verify a claim before filing it; evidence must
still quote changed lines. It gets `Read`, `Grep` and `Glob` only (every other tool removed),
`permissionMode: dontAsk`, no setting sources (a PR's `CLAUDE.md`, `.claude/` hooks or MCP config
never load; the repo's conventions reach the prompt as for every provider), a fresh config dir, no
memory, no persisted session, and an env built from names (never the worker's database URL or App
key). A hook refuses any path that resolves outside the checkout, and a run where that hook could not
answer is thrown away. The checkout is shallow at the head sha, cloned with a contents-read token,
with `.git` and harness config removed.

Before anything is posted, a second run re-reads each `claude` finding in the same checkout,
with the same team memory, and drops what the code does not prove or what memory says not to
flag, re-rating severity as it goes (**Checker model**, default `claude-sonnet-5-6`; its switch, or
`REVIEW_VERIFY_MODEL=off`, posts findings unchecked). If the checker fails, the findings go out as
raised. In the same checkout it says whether the blockers earlier rounds left open are settled; a
provider without a checker answers that in one more structured call, made only when there are any.

Sonnet 5.6 raising and checking is not measured yet. The last eval, 11 labelled PRs on the 5.5
models: Haiku raising with Sonnet checking held 75% precision with no false blockers at ~$0.03 a
review, Opus alone 82% at ~$0.27. For the cheap pairing set **Model** to `claude-haiku-5-5`.

Team memory grows from the PR itself: `@code-whiskers ignore <why>` or a 👎 on a finding records
a don't-flag note on that file, and `@code-whiskers remember [rule|preference|dont-flag|context|lesson]: <text>`
saves a note for the repository (or, on an inline thread, that file), up to 600 characters: a longer
one is refused with a word on why, never cut. Both apply to the next review at once; the console's
Memory → Activity shows and undoes every change. An ignored finding and its note stand and fall
together: bringing the finding back in the console retires the note, and a note that is retired,
deleted or undone brings the finding back. Opening its conversation again on GitHub does not: the
decision is about the whole repository. Ignoring it again with another reason changes the note, unless
somebody reworded it in Memory.

A review is told the notes for the files the PR changes, best match first, each kind in room of its
own so that none pushes out another: 9,000 characters of rules, 6,000 of don't-flag notes, 2,000 of
context and preferences, and 1,500 of lessons, three a file at most. Rules and don't-flag notes that
did not fit are named on the PR: nobody checked the first, and what the second silence may come back.

The harness runs in the worker process, no sandbox: the bot is read-only, and those tool limits,
the path guard and the trimmed env are the boundary.

Knobs in the same settings: effort (medium), max turns (40), max budget per run (unset). Env only:
`REVIEW_AGENT_TIMEOUT_MS` (600000) and `CLAUDE_CODE_EXECUTABLE` (the build ships one at
`dist/claude/claude`). A usage limit retries at
its reset when that is within 15 minutes; a rejected key fails the review saying where to fix it.
Claude runs on `ANTHROPIC_API_KEY` only — no subscription token and no borrowed Claude Code login,
in development too.

Settings → General shows the active reviewer, which keys it has and where from (never their
values), what is missing (for mentions too, which answer through a provider of their own), and a
**Test** button that asks the reviewer, its checker and the mention model for one tiny answer each.
Whatever shares the reviewer's provider and model is not asked, or paid for, twice.

### Coding agents (MCP)

A coding agent can drive a PR to mergeable against the reviewer: push, wait for the review, fix
each blocker until its `done_when` holds, push again. Create a key with the **Review loop and merge**
scope (Settings → API keys); the dialog prints the one line for Claude Code:

```sh
claude mcp add --transport http code-whiskers https://<studio host>/api/mcp \
  --header "Authorization: Bearer cw_…"
```

Tools: `get_pr_context`, `review_status`, `wait_for_review(pr, sha, detail?)`, `request_review`,
`get_findings(pr, detail?)`, `reply_to_finding`, `memory_search`, `memory_write`, `merge_readiness`,
`merge_pr(pr, method?, auto?)`, `get_merge_brief`. Every tool checks that the key's owner is in the installation
that owns the repository. `reply_to_finding` posts on the finding's GitHub thread through the App,
labelled as the agent, so the PR keeps the whole conversation, and the answer follows there within
minutes; a "fixed" hears at once what is left, since only the review of the push that has the fix
closes the finding. A "disagree" has the finding checked against the code, once per round: it is withdrawn
only when a line in the code shows it wrong, and the verdict follows without a push; else it
stands, with the reason. An agent's word alone never settles a finding or teaches memory, and one
whose conversation somebody opened again is not checked for it: that waits for a push or a person.
Agents may add context notes only, and open consoles show one at once. `memory_search` answers the 30
best notes, how many apply in all and whether it left some out. A read-only key can use every tool
that only looks.
[`docs/agent-loop/SKILL.md`](docs/agent-loop/SKILL.md) is a Claude Code skill for the loop (copy it
to `~/.claude/skills/whiskers-loop/`).

`wait_for_review` and `get_findings` answer with a **to-fix digest** by default — the verdict,
round and head on one line, what the review could not read and whether another one would, which
findings of the last round are settled, then one line per blocker (`file:line · severity · claim ·
done when … · still missing: … · id`) and per suggestion — so an agent starts fixing without reading
the review, its inline comments or the brief. `detail: "full"` returns every field (evidence, GitHub
thread).

One `wait_for_review` call lasts 45 seconds at most, because clients and proxies drop a call that
stays silent for about a minute; it then says how far the review is and to call again. It ends at
once when no verdict will come: the review failed (with the reason), the repository is paused, the
PR is closed, or a newer push took over. `review_status` answers the same question without
waiting. `request_review` asks for another review of a push whose review failed or was dropped, or
got no answer for a section or for an open blocker (then only that blocker is looked at), and only
then: three per push at most.

**Docs-only pushes** pass at once: when every file changed since the last reviewed commit matches
the repository's docs paths (`*.md` in any folder and `docs/**` by default; a bare name matches in
any folder; as in `.gitignore`, the last pattern that matches decides and `!docs/api/**` takes files
out again), no model runs. The `code-whiskers review` check completes as "Docs only, not reviewed"
on the last round's verdict, weighed again with what people decided since, and the findings still
open carry over. It is green only when nothing blocks. While a blocker is open the docs are not read
either, but the blocker is checked again, as after any push: docs can be what settles it. The first
push of a PR is always reviewed, a forced re-review always reads, and a lost approval gets a real
review to post it again. On by default; Repositories in the console switches it for each repository
and edits the patterns (30 at most, `PATCH /api/repositories/:id` takes them as `docsPaths`).

The loop ends at `mergeable`, or hands over as `needs_human` after 5 rounds, when two pushes in a
row leave the same blockers standing though they were checked again after each, or when nothing
blocks but a file is too long to read. Either way a **merge brief** is posted on the PR: what each
round fixed or withdrew, what still blocks and what it still misses, non-blocking suggestions, what
the reviewer went without, files it kept returning to, and the team notes it applied. It is one
comment, which every later round, docs-only push and decision keeps current. An alert rule ("A pull
request needs a human", "A pull request can merge") can tell Slack, Discord or a webhook about
either. A blocker a push fixes becomes a lesson note on that file. A person merges unless **Who
merges** (Repositories) lets agents merge too; `merge_readiness` says `may_merge` only when the
verdict on the current head is mergeable, every other check run and commit status on it is green,
and agents may merge there; otherwise `reason` names what is missing.

`merge_pr` merges only then (a review-loop key), through the App, with the head it checked:
GitHub refuses it if a newer commit landed. The method comes from the repository's GitHub
settings narrowed by the base branch's rulesets; when several remain, the base branch's last 30
commits decide (merge commits vs `(#N)` squashes), or the agent passes `method`. It merges only
when GitHub calls the PR `clean` (or `has_hooks`/`unstable`) and never bypasses a ruleset; a
refusal returns GitHub's reason. `auto: true` turns on GitHub auto-merge instead, before the
review lands, only where the base branch requires the `code-whiskers review` check, so GitHub
itself waits for a green review (one that breaks is `action_required`, which is not green); never
once a review handed the PR to a human or CI is red. GitHub waits for the checks the branch requires
and for no others, so require every one that should hold a merge. The bot's approval is no
substitute: one given for an earlier push, or against another base branch, stays until its next
verdict unless the ruleset dismisses stale approvals. The App needs **Contents: read & write**,
**Pull requests: read & write** and **Commit statuses: read** for it. Without the last one the check
runs decide alone and the answer says so, unless GitHub calls the commit `unstable` with every check
run fine: then a status nobody can see is not passing, and the merge waits. Right before it merges
it counts what people have decided by then: a conversation opened again a moment ago holds it.

## Error tracking

Point any Sentry SDK at `https://whiskers.netko.dev/api/<projectId>/envelope` with one of the
project's enabled client keys as `sentry_key` (the DSN does this). Events are grouped into issues by
fingerprint (the SDK's, else the thrown exception plus its top in-app frame, without the ids, numbers
and dates in its message); `/v1/issues` and `/v1/overview` read them. Bodies may be gzip, deflate or br (twice at most, 415 past that), up to
1 MiB on the wire and 20 MiB decoded (413 past that). An envelope brings one event of at most 1 MiB
decoded, as in Sentry's own protocol: a longer one is left out and the worker logs it. A retried
`event_id` is stored once. Browser SDKs may post from any origin: studio answers CORS on `/envelope`
and `/store`, and nowhere else.

There are no source maps yet. A browser stack reads as the bundle sent it, its content hash and
minified function names stay out of the fingerprint so a new build does not reopen every issue, and
its files cannot be matched to commits.

An issue is **unresolved**, **resolved** (now, or in the next release) or **archived** (forever,
until a time, or until N more events or users). Studio records the decision
(`POST /api/triage/issues/lifecycle`) and writes it through to whiskers, which keeps a mirror so
ingest can act on it: a resolved issue that recurs regresses, an archive whose condition runs out
ends and the issue is back in the inbox, and whiskers tells studio
(`POST /api/internal/issues/transition`). `/v1/issues` pages, filters and sorts server-side and
carries `new` / `regressed` / `spiking` badges, `isReturned` for one an archive gave back (both ask
for a list of their own with `regressed=true` and `returned=true`, everything that waits for a
person with `attention=true`) and a 14-day trend;
`/v1/issues/:id`, `/v1/issues/:id/events` and `/v1/issues/:id/events/:eventId` read one issue, an
event with its chain of causes, request, user and contexts as sent (credentials are named, their
values and any card number hidden); `/v1/issues/environments` lists what `environment` can filter on.

## Deploy

Coolify + Railpack, built from the repo root. `bun run repo build --app {app}` emits a
self-contained output plus `{out}/migrate/migrate.js`; `apps/{app}/railpack.json` ships only that.
The start command migrates inside the new container, then starts the server — leave Coolify's
pre-deployment command empty (it runs in the *previous* container, with the previous migrations).
The previous worker keeps serving meanwhile, and all pending migrations are one transaction. One that
changes whiskers' busy tables begins with a lock where the worker's own writes begin, or the two can
deadlock: `project`, where a deletion starts, then `log_line` and `span` (`0017`, `0019`). `issue`
gets none of its own: ingest reads an issue before it writes it, and would stop between the two.
`review` and `finding` come after the worker's own turn, an advisory lock, and only both at once
(`0020`).
Production refuses to boot without its required env. Studio serves the public host; whiskers has
none and is reached at `WHISKERS_URL=http://<whiskers app uuid>:3002` on the Coolify network.

Studio env: `BASE_URL`, `CORS`, `TRUSTED_ORIGINS`, `AUTH_SECRET`, `ENCRYPTION_KEY` (any length;
encrypts webhook URLs and reviewer keys — changing it means re-entering them), `DATABASE_URL`, `WHISKERS_URL`, `GITHUB_CLIENT_ID`/`SECRET`, `GITHUB_APP_SLUG`
(default `code-whiskers`), `INTERNAL_TOKEN`. Whiskers env: `DATABASE_URL`, `WEB_BASE_URL`, `CORS`,
`GITHUB_WEBHOOK_SECRET`, `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY_B64`, `GITHUB_BOT_HANDLE`,
`INTERNAL_TOKEN` (the same value as studio's; without it `/v1` stays closed, no alert is evaluated
and the reviewer settings are not read), `MAX_CONCURRENT_REVIEWS` (default 3),
`TELEMETRY_RETENTION_DAYS` (default 7) and `ERROR_EVENT_RETENTION_DAYS` (default 90); Settings →
General → Limits wins over the last three.
Where the GitHub values come from: [`docs/github-app.md`](docs/github-app.md).

code-whiskers reports its own errors to a code-whiskers project when `SENTRY_DSN` is set (both apps;
studio's browser also needs `VITE_SENTRY_DSN` as a build variable): see `docs/observability.md`.

### On a pull request

Every push is reviewed once: the first push reads the whole PR, later pushes only what they change of
it since the last reviewed commit (a force-push or `@code-whiskers review` reads it all again). What a
merge from the base branch brings in is not read. A push with nothing else in it is no round of the
loop, nor is another review of the same commit. After every push each blocker that is still open is
checked against the code as it is then, so the fix may sit in any file. It is let go of when a line in
the code shows that what it asked for holds, or when somebody answers it, on the PR or by dismissing
it in the console. That a review did not find it again clears nothing, and a check that could not be
made leaves it open and says why. At most 12 are checked after one push: those a coding agent waits
for, those the last push left unchecked, then the most severe. The PR description counts as intended
design. When the head's typecheck-like CI check (`type`, `tsc`, `check-types`, `quality`, `build`) is
green, "callers not updated / missing / does not compile" findings are dropped. Once a commit reviews
clean, the reviewer dismisses its own earlier "changes requested". Generator templates (`*.hbs`,
`turbo/generators/templates/**`) are not reviewed as text. The reviewer reads the repository's
`CLAUDE.md` and `AGENTS.md` (the root one and any above the changed files, plus what they `@import`)
and flags violations as `convention` findings. Up to 32,000 characters of them fit, shared by need; of
a longer one the sections that speak of the changed files are read first. The review names what it had
no room for, of these, of the description or of a long conversation, and says so when the console gave
it no team memory.

One review runs per pull request and three across the instance; the others wait their turn, and their
check says `queued` meanwhile. The newest push wins: a review still waiting for an older one is
dropped, and a running one stops before its next step. Neither posts anything or counts as a round.
Closing the pull request does the same. A new base branch has the whole diff read again, and until
that is done the verdict on the old one clears no merge. A review cut off by a deploy or a crash
starts again on its own, twice per push at most. One that had its verdict only goes on posting it:
nothing is paid for, or posted, twice.

A failed review retries twice (after 30 s and 2 min) before it posts the failure, once per push. Its
check ends as `action_required`, which never satisfies a required check: press **Re-run** on it, or
mention the bot, to try again. An alert rule of kind "A review fails" delivers the failure to Slack,
Discord or a webhook.

A push that arrives while the worker is down is reviewed once it is back: GitHub keeps failed
deliveries for three days, and the worker asks for them again. It never goes looking for work beyond
that. A pull request that was open before the App came, or pushed to while its repository was
paused, is read when somebody pushes to it or asks.

Mention `@code-whiskers` in a PR comment, in a comment on a line or in a reply on a review thread. It
answers there, and only insiders of the repository; the worker's log names whoever it refused. A
mention in a quote or in code only repeats one, and is not answered:

| Mention | Does |
| --- | --- |
| `@code-whiskers fix` | on a thread: a committable suggestion for what the thread is about; on the PR: a proposed change for each open blocker, or for what you name after it — it never pushes |
| `@code-whiskers review` | reviews the current head again, even if it was reviewed, or says why not (paused, closed) |
| `@code-whiskers ignore [why]` | on a review thread: dismisses the finding for the whole repo and resolves the thread |
| `@code-whiskers <question>` | on a thread: answers from the finding and the file at head; on the PR: from its changes, the files you name first. Of a PR too large to read at once, the answer says which files it did not read; so does a proposed change |

Or skip typing — react on one of its review comments (write access needed). They are read every
minute, and every quarter of an hour once the last review is three days old: for 30 days while the PR
is open, for one day after it closed.

| React | Same as |
| --- | --- |
| 👎 | `@code-whiskers ignore`, silently — the thread resolves, no reply |
| 🚀 | `@code-whiskers fix` |
| 😕 | `@code-whiskers why?` |

A request that comes to nothing is answered too, also when a deploy replaces the worker in the middle
of it: what was not done, why, and what to do next. What a model wrote and GitHub did not take is
posted when the same is asked again within the hour, without asking the model twice.

An insider's reply, 👎 or resolved thread counts as an answer: that finding is not raised again on the
PR. Insiders are the repository's owners, members and collaborators and anyone with write access, never
a bot. Asking for something (`fix`, `review`, a question) is not an answer, and what an outsider
writes, reacts or resolves settles nothing: the finding stays open and the next review reads what was
said. If the bot closed a conversation too early, open it again: the finding counts again, until a
push writes a line that settles it or one of you resolves the conversation or reacts 👎. A reply there
only says why, for the next check to read.

A decision needs no push to count. `ignore`, a 👎, a thread resolved or opened again, and a finding
dismissed or brought back in the console update the check, the bot's own review and the merge brief
without a model; when a review is running, right after it. A plain reply counts with the next of
these, or with the next push. A pull request the reviewer could not read whole is not approved by
answering its last blocker: the reply to `ignore` says what gets the rest read.

**For a coding agent in the loop.** The check run's title is the loop verdict and the round:
`Mergeable` (success), `Needs changes` or `Blocked` (a critical; both failure). Its details end
with the verdict contract as fenced JSON, and `GET /v1/reviews/pr/<owner>/<repo>/<number>` (an API
key will do) returns the same for the latest completed review: blockers and suggestions with ids
that survive rounds, a one-line "done when" per blocker, what the last check of an earlier one still
missed, and the ids fixed or withdrawn since the last round.
With `is_replaced: true` that commit was to be reviewed again: do not merge on it.
A blocker a push fixes gets a `Fixed in <sha>.` reply with the reason and the line that shows it, and
its thread resolved. What one that was checked again still misses stands in the check's details, and
on its thread too where a coding agent had called it fixed, or wrong. The bot still never pushes; a
person merges, or the agent where the repository lets it. Details in `docs/architecture.md` → The fix
loop.

### Sending data in

- **Errors** — **New project** in the console (`/console/projects/new`) names it and leads to its
  setup (`/console/projects/<id>/setup`, there to come back to): pick a platform, copy the steps with
  the DSN filled in, and watch the first event land. **Send a test event** makes a synthetic error on
  the server, no SDK needed: it proves that events are stored, not that the app sends them or that an
  alert would fire. A project has any number of client keys (`/console/projects/<id>`: add, rename,
  disable, delete — never the last enabled one); every enabled key is a valid DSN.
- **Releases and deploys** — events carry `release` from `Sentry.init`, and each new one becomes a
  release. Report deploys from CI or Coolify with the same client key (one line, also on the
  project's page):

  ```bash
  curl -fsS -X POST https://<host>/api/<projectId>/deploys -H "Authorization: DSN <client key>" -H "Content-Type: application/json" -d "{\"version\":\"$SOURCE_COMMIT\",\"environment\":\"production\"}"
  ```

  Optional fields: `commitSha` (when the version is not a commit itself), `url` (a web address),
  `name`, `repository` (must match the project's linked one), `deployedAt` (with its offset; a time
  ahead of now counts as now).
  With a repository and a sha, whiskers reads the commits since the previous release through the
  GitHub App, links each to its PR and review, and flags suspect commits on issues.
- **Logs and traces** — OTLP over HTTP with JSON bodies: point an exporter at
  `https://<host>/otlp` with `OTEL_EXPORTER_OTLP_PROTOCOL=http/json`, `OTEL_METRICS_EXPORTER=none`
  (there is nowhere for metrics to go) and an enabled client key in the header `x-codewhiskers-key`
  or as `Authorization: Bearer`. `service.version`, `deployment.environment.name` and
  `service.owner` in `OTEL_RESOURCE_ATTRIBUTES` say which version runs where, and whose it is.
  Records that cannot be kept come back in OTLP's `partialSuccess`. Protobuf is refused with a 415
  that says so. The Java, .NET and Ruby SDKs only send protobuf, and so does Go for logs: put an
  OpenTelemetry Collector in front of them whose `otlp_http` exporter (`otlphttp` before 0.144) has
  `encoding: json`, or use the config the project's setup page has under OpenTelemetry. Python needs
  the package `opentelemetry-exporter-otlp-json-http`. Of what a Sentry SDK sends, only the errors
  are kept.
- **Reading** — `/v1/*` answers a member's browser or `Authorization: Bearer cw_…` from an API key
  (read-only). A key whose owner lost access gets a 403 with `reason: "no-instance-access"`.

## Verify

```bash
bun run check-types && bun run fmt-lint && bun run test
```

CI also starts what a deploy starts. To see it here, build both apps and let `smoke` run them the
way their image does, on empty databases it makes on your local Postgres (or the server in
`DATABASE_URL`) and drops again:

```bash
bun run repo build --app studio && bun run repo build --app whiskers
bun run repo smoke --then 'bun run test:sentry-sdk'
```

`bun run test:sentry-sdk` sends a real Sentry SDK's events in through studio and reads them back. On
its own it runs against the two dev servers started with `PORTLESS=0`.
