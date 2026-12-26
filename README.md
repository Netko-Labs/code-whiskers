# CodeWhiskers

Code review, error tracking and logs for teams who'd rather ship, on a server of your own.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/overview-dark.webp">
  <img alt="The console's overview: what needs a person, the errors, deploys, reviews and alerts of the last week, and who did what" src="docs/images/overview-light.webp">
</picture>

- **Review.** A GitHub App reads every push to a pull request with the model you choose, comments on
  the lines, and answers with a check: may this be merged or not. When a later push fixes a finding,
  it closes the conversation itself. Coding agents work through the same findings over MCP.
- **Errors.** Any Sentry SDK can send to it. Errors become issues with the release that brought them
  and the commits to suspect, and one that was resolved and comes back says so.
- **Logs and traces.** OpenTelemetry over HTTP, linked to the errors of the same request.
- **One inbox** for whatever needs a person, and alerts to Slack, Discord or a webhook.

One team runs one instance, with its own GitHub App and its own model key. There is no plan and no
quota: limits are settings.

## What it looks like

On the line, under the bot's name:

> **High · bug** — Two workers can book the same refund
>
> Both read `row.booked` before either marks the row, so the refund is booked twice.
>
> _Done when a refund that two workers pick up at the same time is booked once_
>
> <sub>React 👎 to dismiss · 🚀 to fix · 😕 to explain</sub>

After the push that settles it, in whichever file:

> Fixed in `20b366c`. Every job takes a lock on its refund before it books it, so the second worker
> finds it booked.
>
> Shown by `src/queue.ts:5`.
>
> <sub>Open this conversation again to bring the finding back.</sub>

The check `code-whiskers review` goes from `Needs changes — round 1 · 1 high` to
`Ready to merge — round 3 · no findings`. [`docs/reviews.md`](docs/reviews.md) has the rest: what a
push sets off, how to answer a finding, what the verdicts mean, how agents take part.

## Run it

You need [Bun](https://bun.sh) 1.4, Docker, and a GitHub account to sign in with.

```bash
bun install
cp apps/studio/sample.env apps/studio/.env
cp apps/whiskers/sample.env apps/whiskers/.env

bun run repo dev --app whiskers   # https://whiskers.localhost
bun run repo dev --app studio     # https://studio.localhost, in a second terminal
```

`dev` starts the app's Postgres, applies its migrations and runs the server. GitHub is the only way
to sign in, so [create a GitHub App](docs/github-app.md), put its values into the two `.env` files
and restart.

- **No Docker?** Create an empty database for each app on a Postgres 17 of your own and put them in
  `DATABASE_URL`. Then run `db:migrate` and `serve` where it says `dev`.
- **The `.localhost` addresses** come from [portless](https://portless.sh). It asks for your
  password the first time, to trust its certificate and to take port 443. With `PORTLESS=0` the apps
  run on `localhost:3000` and `localhost:3002`: set `BASE_URL` and `WHISKERS_URL` in studio's `.env`
  and `WEB_BASE_URL` in whiskers' to those.

## How it fits together

```mermaid
flowchart LR
  GH[GitHub App] -->|webhooks| S[studio]
  APP[your apps] -->|errors, logs, traces, deploys| S
  U[people, coding agents, scripts] --> S
  S <-->|internal network| W[whiskers]
  W --> M[model provider]
  S --- DBS[(what people decide)]
  W --- DBW[(what machines produce)]
```

**Studio** (`apps/studio`) has the public address: the console, sign-in, and everything a person
decides. It hands webhooks and incoming data on as they came. **Whiskers** (`apps/whiskers`) is the
worker without a public address: it reviews, takes in errors, logs and traces, and answers what the
console asks. Each has its own Postgres, and both hold the same `INTERNAL_TOKEN`.
[`docs/architecture.md`](docs/architecture.md) goes table by table.

## Connect a repository

1. Create the App with the fields in [`docs/github-app.md`](docs/github-app.md) and give both apps
   its values.
2. Sign in and install the App on the account whose pull requests should be reviewed. On a fresh
   instance that first account is in. Every later one waits in Settings → GitHub until a member lets
   it in.
3. Open Settings → General, pick the reviewer's provider and add its key: OpenRouter, Vercel AI
   Gateway, OpenAI, or Claude as an agent that reads around in the repository. **Test** asks each
   model for one tiny answer.
4. Open a pull request. The check appears within seconds and the review follows. To let it hold
   merges, require `code-whiskers review` on the base branch. The bot's approval does not hold them:
   one from an earlier push counts on GitHub until the next verdict, unless the branch's rules
   dismiss stale approvals.

**Setup** on the Overview lists what is still missing, until everything works.

Who reaches an approved repository on GitHub gets in and sees the errors, logs, traces and reviews
of the whole instance. There are no roles: the rules, notes and pull requests of an account are up
to all its members alike. GitHub is asked again on every visit and once a day, so whoever leaves the
organization loses access, API keys included.

## Connect an app

**New project** in the console gives an app its DSN, shows the steps for its platform with the DSN
filled in, and says when the first event has landed.

- **Errors**: hand the DSN to a Sentry SDK. `release` and `environment` in its `init` are what
  issues, releases and alerts go by. A JavaScript one sends an error that equals the one before it
  only once; the project's setup page has the line that sends each.
- **Deploys**: tell it what runs where, from CI or a post-deployment command. With a repository
  linked to the project, the release then shows its commits, their pull requests and reviews:

  ```sh
  curl -fsS --retry 5 -X POST https://<studio host>/api/<project id>/deploys \
    -H "Authorization: DSN <client key>" -H "Content-Type: application/json" \
    -d "{\"version\":\"$SOURCE_COMMIT\",\"environment\":\"production\"}"
  ```

  The version is the `release` the app sends with its errors: two names would make two releases.
  `commitSha` names the commit when the version does not. `name`, `url`, `repository` and
  `deployedAt` (ISO 8601, or Unix time) are optional.
- **Logs and traces**: what an OpenTelemetry SDK reads when it starts:

  ```sh
  OTEL_SERVICE_NAME=checkout
  OTEL_RESOURCE_ATTRIBUTES=service.version=1.4.0,deployment.environment.name=production,service.owner=payments
  OTEL_EXPORTER_OTLP_ENDPOINT=https://<studio host>/otlp
  OTEL_EXPORTER_OTLP_PROTOCOL=http/json
  OTEL_EXPORTER_OTLP_HEADERS=x-codewhiskers-key=<client key>
  OTEL_METRICS_EXPORTER=none
  ```

  Bodies are JSON; protobuf is refused with a 415 that says so. JavaScript, PHP and Go's traces send
  JSON when asked, PHP only with `OTEL_PHP_AUTOLOAD_ENABLED=true` beside these. Python needs
  `opentelemetry-exporter-otlp-json-http`, with `OTEL_TRACES_EXPORTER` and `OTEL_LOGS_EXPORTER` set
  to `otlp_json_http`. Go's logs and the other languages go through an OpenTelemetry Collector whose
  `otlp_http` exporter (`otlphttp` before 0.144) has `encoding: json`. The project's setup page has
  its config.
- **An error on the trace of its request**: a Sentry SDK gives it a trace id of its own until its
  `init` takes OpenTelemetry's, with `integrations: [Sentry.openTelemetryIntegration()]` in Node.js
  and Bun. In Python, install `sentry-sdk[opentelemetry-otlp]`, use
  `from sentry_sdk.integrations.otlp import OTLPIntegration` and pass
  `OTLPIntegration(setup_otlp_traces_exporter=False)` in `integrations`. Leave the SDK's own trace
  sample rate unset. [Other languages](https://docs.sentry.io/concepts/otlp/sentry-with-otel/).

What it does not do: source maps and debug files (a browser's stack reads as the bundle sent it, an
iPhone's as libraries and addresses), metrics, and whatever a Sentry SDK sends besides errors.

## Connect a coding agent, or a script

Settings → API keys makes both kinds of key. One with the scope **Review loop and merge** lets an
agent drive a pull request to mergeable: read the findings, fix, object, ask again, and merge where
the repository allows it. For Claude Code:

```sh
claude mcp add --transport http code-whiskers https://<studio host>/api/mcp \
  --header "Authorization: Bearer cw_…"
```

Any other MCP client that can send a header connects the same way, over streamable HTTP.
[`docs/reviews.md`](docs/reviews.md) lists the tools, and
[`docs/agent-loop/SKILL.md`](docs/agent-loop/SKILL.md) is a skill for the loop: copy it to
`~/.claude/skills/whiskers-loop/`.

A read-only key reads what the console reads, under `/v1`:

```sh
curl -H "Authorization: Bearer cw_…" "https://<studio host>/v1/issues?limit=5"
```

## Deploy

Two apps, each with a Postgres 17 database of its own, built from the root of the repository. It is
made for [Coolify](https://coolify.io) with [Railpack](https://railpack.com); any host that runs Bun
will do.

1. Create one app per folder. Set the build variable `RAILPACK_CONFIG_FILE` to
   `apps/studio/railpack.json` and `apps/whiskers/railpack.json`.
2. Give studio the public address, and whiskers none: studio reaches it on the internal network.
   They listen on 3000 and 3002, unless `PORT` says otherwise.
3. Set the variables below. An app that misses one marked with * does not start, and names it.
4. Leave Coolify's pre-deployment command empty. The start command migrates the database in the new
   container and then starts the server, while the old container still answers.

Without Railpack: `bun run repo build --app <app>` builds, and `startCommand` in the app's
`railpack.json` runs what it built, with the `variables` there set. Claude as the reviewer needs
`git` beside the worker. `/api/health` on studio and `/health` on whiskers say whether they are
well. Run one studio; there may be several workers.

| studio | |
| --- | --- |
| `BASE_URL` * | Its public address, `https://…` |
| `DATABASE_URL` * | Its Postgres |
| `WHISKERS_URL` * | The worker on the internal network, `http://<host>:3002` |
| `INTERNAL_TOKEN` * | The same in both apps: `openssl rand -hex 32` |
| `AUTH_SECRET` * | Signs the sessions: `openssl rand -base64 32` |
| `ENCRYPTION_KEY` * | Encrypts webhook addresses and model keys: `openssl rand -base64 32`. After a change they have to be entered again |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_APP_SLUG` | From the GitHub App |
| `TRUSTED_ORIGINS` | Other addresses it is opened at, separated by commas. Signing in leads from them to `BASE_URL`, the one GitHub returns to |

| whiskers | |
| --- | --- |
| `DATABASE_URL` * | Its own Postgres |
| `WEB_BASE_URL` * | Studio's address: where the worker asks it, and what its comments link to |
| `INTERNAL_TOKEN` * | The same as studio's |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY_B64`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_BOT_HANDLE` | From the GitHub App |
| `MAX_CONCURRENT_REVIEWS`, `ERROR_EVENT_RETENTION_DAYS`, `TELEMETRY_RETENTION_DAYS` | 3 reviews at once, errors kept for 90 days, logs and traces for 7, unless Settings → General → Limits says otherwise |
| `INGEST_ERRORS_PER_MINUTE`, `INGEST_TELEMETRY_PER_MINUTE` | What one project may send in a minute: 600 errors, 30,000 log lines and spans, unless the same page says otherwise |

Both log from `info` up, unless `LOG_LEVEL` says otherwise. The reviewer's own variables are in
[`docs/reviews.md`](docs/reviews.md), those for reporting the apps' own errors in
[`docs/observability.md`](docs/observability.md).

- **Back up** both databases and `ENCRYPTION_KEY`. The worker's holds the projects and their keys.
- **A rolling deploy** leaves about a second in which the proxy still sends to the container that
  just closed. A webhook lost that way is asked for again within minutes, an error event is not.
  With Traefik, a `retry` middleware on studio's router closes the gap: it repeats what never
  reached a container, a `POST` like anything else, and nothing that did. Its labels are
  `traefik.http.middlewares.<name>.retry.attempts=4` and
  `traefik.http.middlewares.<name>.retry.initialinterval=100ms`, and `<name>` joins the list in
  `traefik.http.routers.<studio's router>.middlewares`.
- **Going back** one version works as it is, because every deploy runs the old code on the new
  tables. Further back, or to a studio from before 25 December 2026, see *Deploying* in
  [`docs/architecture.md`](docs/architecture.md).

## Work on it

```bash
bun run check-types && bun run fmt-lint && bun run test
```

Once both apps are built, `bun run repo smoke` starts them as a deploy would. It makes databases of
its own for that, on the server in `DATABASE_URL` or else the one `dev` starts for studio, and drops
them again. `bun run repo` lists every other command.

| Read | For |
| --- | --- |
| [`docs/reviews.md`](docs/reviews.md) | The reviewer: on a pull request, its settings, coding agents |
| [`docs/github-app.md`](docs/github-app.md) | The GitHub App, field by field |
| [`docs/architecture.md`](docs/architecture.md) | Tables, flows, background work, limits |
| [`docs/observability.md`](docs/observability.md) | How the apps report their own errors |
| [`docs/design-system.md`](docs/design-system.md), [`docs/brand.md`](docs/brand.md) | The console's parts; colors, type and voice |
| [`docs/conventions.md`](docs/conventions.md), [`CLAUDE.md`](CLAUDE.md) | How code is written here |
