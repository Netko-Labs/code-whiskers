# CLAUDE.md

Rules for code style, folder structure and commits that would hold in any repository:

@docs/conventions.md

The rest of this file is what holds in this one.

## The two apps

Bun 1.4.0, TypeScript 7 (native `tsc`), Turborepo, Biome.

- **`apps/studio`**: the console (TanStack Start, React 19, Tailwind v4, Base UI, Tabler Icons) and
  the API for everything a person creates or decides: sign-in with GitHub (better-auth) and who gets
  in, repositories, triage, repo memory, alert rules and where they are sent, API keys, saved
  queries, settings. It owns the **public hostname**.
- **`apps/whiskers`**: the **worker**, without a public host in production. It reviews pull requests
  (it comments and never pushes code), takes errors from Sentry SDKs, deploys from CI, logs and
  traces over OTLP, and evaluates the alert rules.

Both are layered as `packages/{studio,whiskers}/{domain,repository,service,api}`, with their env in
`packages/configs/{app}-config`. What both need is in `packages/shared/*`.

**Two databases, one rule**: studio owns what a person creates or decides, whiskers what machines
produce at volume. They talk over HTTP and never open each other's database, so no foreign key
crosses. Tables, jobs, routes and flows are in `docs/architecture.md`.

## Between the apps

- **Studio forwards, the worker checks.** `/webhooks/*`, `/api/:projectId/{envelope,store,deploys}`
  and `/otlp/*` reach the worker byte for byte (`forwardToWhiskers`), because GitHub's signature and
  the project keys are verified there, against the original body.
- **`INTERNAL_TOKEN` is the one credential between them**, sent both ways as
  `authorization: Bearer …`. For `/v1/*` studio checks the caller (a session, or a `cw_` API key for
  `GET`, of someone with access) and puts the token in place of what they sent; the worker answers
  `/v1` and `/internal` only with it. Whiskers sends the same to studio's `/api/internal/*`.
- **Decisions stay in studio.** Whiskers asks for them (suppressions, memory, alert rules, paused
  repositories, the reviewer's settings and keys) and reports what happened. Studio delivers the
  alerts, so a webhook secret never leaves it.
- **Realtime.** Whoever changes something names a topic, and the console asks again for the queries
  behind it instead of polling. Whiskers announces `reviews`, `issues`, `logs` and `traces`
  (`announce`, gathered for a second); studio publishes `alerts`, `memory`, `repositories` (their
  switches, and what a GitHub sync finds), `triage` (any decision, assignment or comment), `issues`
  when an issue's lifecycle changes, and `reviews` with `triage` for a decision about a finding
  (`FINDING_DECISION_TOPICS`).
  Browsers hear it on the WebSocket `/realtime`, a Nitro handler in
  `apps/studio/src/server/realtime/`. A new topic goes into `LATE_TOPICS` too, which gives it a
  message of its own: a tab from before the deploy drops a message that names a topic it does not
  know. The bus lives in studio's process, so studio is one replica.

## Before you change…

- **the API**: Elysia is a pre-release (`2.0.0-beta.14`), and most of its documentation and plugins
  are about 1.x. Routes live in the api packages, composed into one `app` each, and validators take
  the zod schemas of `domain` as they are. What studio serves beside its `app` (`/api/auth`,
  `/api/health`, `/api/monitor`, `/v1`, `/otlp`, `/webhooks`) are route files in
  `apps/studio/src/routes`. What the console and studio read of the worker is held against its
  routes in `apps/studio/contract`, by `check-types`: a new read gets its line there.
- **a table**: `bun run repo db:generate --app {app}` writes the migration; commit its SQL, snapshot
  and journal entry together, or CI fails. Drizzle skips an entry whose `when` is not later than the
  last one it ran, without a word. Migrations run in the new container while the old one still
  serves, so what the running version reads and writes has to survive them.
- **a page**: read `docs/design-system.md` first. Tests hold its rules over all pages (titles,
  addresses, ages, toolbars, wording, touch targets): when one fails, the page is wrong, not the
  test. Voice, colors and the mark are in `docs/brand.md`; the icons in `apps/studio/public/` are
  generated in `Netko-Labs/brand-assets` (`code-whiskers/scripts/mark.ts`), so change them there.
- **what an app needs to build or boot**: CI generates an app from
  `turbo/generators/templates/app-tanstack/`, builds it and starts it like a deploy. Keep it
  working.
- **Nitro**: `patches/nitro@…patch` makes WebSockets and slow first pages work under
  `bun --bun vite dev`, and has the built server refuse a body past 25 MiB, for which Nitro has no
  setting. Its header says which part can go, and when.

## Commands

`bun run repo` lists them all.

| | |
| --- | --- |
| `bun run repo dev --app {app}` | database in Docker, migrations, dev server at `https://{app}.localhost` ([portless](https://portless.sh)). `PORTLESS=0` serves `localhost:3000` (studio) and `:3002` (whiskers) |
| `bun run repo serve --app {app}` | the dev server alone |
| `bun run repo db:generate\|db:migrate\|db:push --app {app}` | write a migration, run them, push the schema without one |
| `bun run repo reset --app {app}` | an empty, migrated local database |
| `bun run check-types`, `bun run fmt-lint`, `bun run fmt-lint:fix`, `bun run test` | the whole repository |
| `bun run repo build --app {app}` | the production build, which needs no secrets |
| `bun run repo smoke` | starts both builds as a deploy does. `--then 'bun run test:sentry-sdk'` sends a Sentry SDK's events through them |
| `bun run gen:app [name]`, `bun run gen:lib` | a new app like studio with its packages, a new shared package |

## Tests

- Before you hand work over: `check-types`, `fmt-lint` and `test`. After a change to a build, a
  start command, required env or a runtime dependency also both builds and `smoke`.
- Run one package's tests with `bun run test` in its folder. `bun test <path>` from the root skips
  the preload that gives them a database.
- Queries and mutations run against a real Postgres inside `bun test` (`packages/shared/test-db`),
  with the real migrations and without Docker.
  `packages/studio/service/tests/github-membership.test.ts` is a good one to start from.
- The worker's public routes are tested over HTTP in `apps/whiskers/tests`, with GitHub and studio
  answered in-process.
- No test may reach a model: a call costs money. The fakes are in
  `packages/whiskers/service/tests/support`.

## Deploy

Coolify with Railpack, built from the repository root;
`RAILPACK_CONFIG_FILE=apps/{app}/railpack.json` picks the app. The image holds the build output,
Bun, `curl` and, for the worker, `git`: what is not in `apps/studio/.output` or `apps/whiskers/dist`
does not exist at run time. The start command migrates and then serves; Coolify's pre-deployment
command stays empty, because it runs in the previous container. Production refuses to boot without
its required env (`assertProductionEnv` in each config package). Studio serves
`https://whiskers.netko.dev` and reaches the worker at `WHISKERS_URL`, its address on Coolify's
network.
