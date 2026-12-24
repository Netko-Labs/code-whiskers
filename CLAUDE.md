# CLAUDE.md

This file applies to the whole repository unless a deeper `CLAUDE.md` overrides it.

## Conventions

Portable code-style and folder-structure rules live in a reusable file imported here:

@docs/conventions.md

That file covers **Vocabulary**, **Modules & Scope** (the `lib/` + `shared/` model), **Backend
Layering**, **Component Authoring**, **State & Wiring**, **Code Style**, and **Workflow** (working
principles, task management, and the commit convention). The sections below stay in this file because
they describe this repo's specific topology, scaffolding, and commands.

## Repository Overview

- Runtime and package manager: `bun@1.4.0`
- TypeScript 7 (native `tsc`); dev servers run through **portless** (`https://{app}.localhost`, names in `portless.json`, `PORTLESS=0` to bypass)
- Monorepo tooling: Turborepo
- Two apps:
  - `apps/studio` — TanStack Start (React 19, Tailwind, Base UI, Tabler Icons) frontend + an Elysia backend for everything a human creates or decides: auth (better-auth: GitHub OAuth + jwt/jwks), GitHub sync, triage decisions and comments, repo memory (notes the reviewer reads and learns), API keys, webhook integrations, alert rules, saved queries. Owns the **public hostname** and forwards the whiskers surfaces to the worker via `forwardToWhiskers` (`packages/studio/api/src/shared`), byte-for-byte so HMAC/DSN checks still happen in whiskers: `/webhooks/*`, `/api/:projectId/envelope|store` (Sentry), `/api/:projectId/deploys` (CI, client key), `/otlp/*` (OTLP/HTTP JSON, project key) and `/v1/*` (the read API — a browser session or a read-only `cw_` API key; POST needs a session). `WHISKERS_URL` points at the worker (internal DNS in Coolify).
  - `apps/whiskers` — the 360 code tool **worker** (own process, `https://whiskers.localhost` locally, no public host in prod): GitHub webhook -> AI PR review (provider, models and keys set in Settings → General, env as fallback: `openrouter` default, `ai-gateway`, `openai` via the AI SDK, or `claude` via the Claude Agent SDK over a read-only checkout; see README → Reviews; the bot never pushes — `@code-whiskers fix` replies with a suggestion), Sentry-SDK-compatible error ingest, read-only `/v1` insights. Packages: `packages/whiskers/{domain,repository,service,api}` + `packages/configs/whiskers-config`.
- Studio packages: `packages/studio/{domain,repository,service,api}` (auth + forwarder) + `packages/configs/studio-config`.
- **Two databases, one rule**: studio owns what a human creates or configures, whiskers owns what machines produce at volume. Studio is the source of truth; whiskers is a worker. They talk over HTTP (`/v1/*` out, `/api/internal/*` back) and never open each other's connection — no cross-database foreign keys. Full table-by-table breakdown in `docs/architecture.md`.
- Shared tooling and UI live under `packages/shared/*` (`cli`, `logger`, `observability`, `test-db`, `ui`, `typescript-config`).
- **Dogfooding**: studio (server + browser) and whiskers report their own errors to a code-whiskers project via the Sentry SDKs (`packages/shared/observability`), off unless `SENTRY_DSN` / `VITE_SENTRY_DSN` (build) are set. Errors only; the ingest paths are dropped in `beforeSend` so the sink never reports into itself. See `docs/observability.md`.
- **Brand**: `docs/brand.md` (colors, type, voice, rules). **Design system**: `docs/design-system.md` (tokens, motion, shell, shared components under `apps/studio/src/components/shared/*`, page anatomy, empty/loading/error rules) — read it before building console UI. The ensō mouse mark and expressions ship from `@code-whiskers/ui/brand` (`CatMark`, `CatExpression`); static cuts in `apps/studio/public/` are generated from `Netko-Labs/brand-assets` (`code-whiskers/`, `bun run code-whiskers:sync ../code-whiskers`) — edit `code-whiskers/scripts/mark.ts` there, not here. Fonts are Inter (interface) + JetBrains Mono (evidence); brand color tokens (`ink`, `paper`, `fog`, `hairline`, `ash`, `severity-*`) are Tailwind theme colors in `globals.css`.

When extending the template with additional apps, colocate app-specific packages under `packages/{app-name}/*` and config under `packages/configs/{app-name}-config`. Keep cross-cutting concerns in `packages/shared/*`.

## Backend Layering

The generic layering pattern and per-layer folder structure (`domain → repository → service → api →
ui`, plus `lib/`/`shared/` and the `domain` folder vocabulary) live in **Backend Layering** in
`@docs/conventions.md`. This section records only the concrete studio-stack specifics:

- `apps/studio` backend: better-auth at `/api/auth` (GitHub OAuth + `jwt`/`jwks`), plus the human-owned API — `/api/triage`, `/api/memory`, `/api/keys`, `/api/integrations`, `/api/alerts`, `/api/saved-queries`, `/api/members`, `/api/instance`. Machine-produced data (reviews, findings, issues, events, logs, spans) lives in whiskers. Whiskers reads human decisions from studio's `/api/internal/*` (suppressions, memory, alert rules, repository watch, reviewer settings + decrypted keys) with `INTERNAL_TOKEN`, and asks studio to deliver alerts so webhook secrets never leave studio. Whiskers also announces what changed (`POST /api/internal/events`, coalesced per second: `reviews`/`issues`/`logs`/`traces`; studio itself also publishes `alerts`/`memory`, and `issues`/`reviews` when somebody decides about an issue or a finding); studio fans that out over a Nitro WebSocket at `/realtime` (crossws handler in `apps/studio/src/server/realtime/`, not Elysia — studio only calls `app.handle()`), session-bound and Origin-checked, and the console invalidates the matching React Query keys instead of polling. The bus is in-process (studio is one replica); `patches/nitro@…patch` makes WebSockets work under `bun --bun vite dev`. Put `drizzle-zod` entities in the relevant `domain` package (`createInsertSchema()`/`createUpdateSchema()`/`createSelectSchema()`).
- `apps/whiskers` is a **standalone** Elysia server started with `.listen()`. Elysia validators accept `drizzle-zod`/zod schemas directly (Standard Schema).
- **Cross-service auth**: studio mints a JWT (`GET /api/auth/token`); whiskers verifies it against studio's JWKS (`/api/auth/jwks`) with `jose` — no shared secret.
- **Elysia 2 (pre-release, `2.0.0-beta.14`)**: the whole repo type-checks under TypeScript 7's native `tsc`. `@elysiajs/cors` has no Elysia-2 build yet, so whiskers CORS is hand-rolled in `packages/whiskers/api/src/app.ts` (a `request` hook + an `OPTIONS` preflight route). **All routes live in the api package** — `packages/whiskers/api/src/routes/{webhooks,ingest,insights,telemetry,…}.ts` — composed into the one exported `app`; the app entry (`apps/whiskers`) just `.listen()`s it.

## Scaffolding

- **`bun run gen:app [name]`** — Turbo generator in `turbo/generators/config.ts`. Creates a studio-type app under `apps/{name}` (own `compose.yml`, `sample.env` and `railpack.json`) plus layered packages (`domain`, `repository`, `service`, `api`) and `packages/configs/{name}-config`. CI generates one on every pull request and starts it as a deploy does, so keep the template working when you change what an app needs to build or boot.
- **Studio template** — `turbo/generators/templates/app-tanstack/`. TanStack Start + Elysia HTTP API: `~/*` path alias, `components/core/root/` shell, Eden Treaty client under `src/integrations/eden/`, TanStack Query provider, `@code-whiskers/ui`, Nitro + Vite 8.
- **Reference app** — treat `apps/studio` as the living example when extending a generated app. Root `CLAUDE.md` applies to all apps unless an app adds a local override.
- **`bun run gen:lib`** — shared library under `packages/shared/{name}`.

## Commands

- Studio (frontend + auth) development: `bun run repo dev --app studio` (https://studio.localhost)
- Whiskers (360 code tool) development: `bun run repo dev --app whiskers` (https://whiskers.localhost)
- Bypass portless (plain `localhost:3000` / `:3002`): `PORTLESS=0 bun run repo dev --app <app>`
- Web production build: `bun run repo build --app studio`
- Studio dev server alone, without docker or migrations: `bun run repo serve --app studio`
- Docker up/down: `bun run repo docker:up --app studio` / `bun run repo docker:down --app studio`
- Repo typecheck: `bun run check-types`
- Repo lint and formatting check: `bun run fmt-lint`
- Repo lint and formatting fix: `bun run fmt-lint:fix`
- Repo tests: `bun run test`
- Start the builds as a deploy does (CI's `production` job): `bun run repo smoke`, with `--then 'bun run test:sentry-sdk'` to send a Sentry SDK's events through them
- Generate app: `bun run gen:app`
- Generate library: `bun run gen:lib`
- Studio DB generate: `bun run repo db:generate --app studio`
- Studio DB migrate: `bun run repo db:migrate --app studio`
- Studio DB push: `bun run repo db:push --app studio`
- Reset an app's local database: `bun run repo reset --app studio`

## Deploy

Coolify + Railpack, built from the repo root. `bun run repo build --app {app}` emits a self-contained output (`apps/studio/.output` via Nitro's bun preset, `apps/whiskers/dist` via `bun build --target bun`, plus this platform's native `claude` binary at `dist/claude/claude` for the `claude` reviewer) plus `{out}/migrate/migrate.js` + the drizzle folder. `apps/{app}/railpack.json` (select per Coolify app with `RAILPACK_CONFIG_FILE=apps/{app}/railpack.json`) runs that build and ships only the output + bun into the runtime image; the start command runs `{out}/migrate/migrate.js` in the new container before the server (Coolify's pre-deployment command stays empty — it runs in the previous container). Production refuses to boot without its required env (`assertProductionEnv` in each config package; studio checks from a Nitro plugin because the build runs with `NODE_ENV=production` and no secrets). `db:migrate` uses the same `src/db/migrate.ts` locally. The build forces `NODE_ENV=production` (a dev value in `.env` would make Vite emit a development SSR bundle) and needs no secrets. In prod studio serves `https://whiskers.netko.dev` and whiskers has no public host; studio reaches it at `WHISKERS_URL=http://<whiskers app uuid>:3002` on the Coolify network. Devtools are a dev-only lazy import (`components/core/root/root-devtools.tsx`) — Solid-based devtools must never reach the SSR bundle.

## Verification

- Start with the smallest relevant check for the code you changed, then broaden as needed.
- Before handing work off, run the relevant subset of:
  - `bun run check-types`
  - `bun run fmt-lint`
  - `bun run test`
  - `bun run repo smoke` after both builds, when the change touches a build, a start command, required
    env or a runtime dependency
- If database code changes, run the appropriate `db:*` command or explain why it was not run.
- Queries and mutations are tested against a real Postgres that runs inside `bun test`
  (`packages/shared/test-db`, wired by each service package's `bunfig.toml`): no Docker, real
  migrations. Start from `packages/studio/service/tests/github-membership.test.ts`.
- The worker's public doors (webhooks, ingest) are tested over HTTP in `apps/whiskers/tests`: same
  database, GitHub and studio answered in-process, and no test can reach a model.
- If you cannot run a command, document the reason and note the remaining risk.

## Handoff Notes

- Reference concrete files and commands when summarizing work.
- Call out any follow-up steps needed when contracts or shared packages change.
- Commit freely at logical checkpoints, following the **Commit Convention** in
  `@docs/conventions.md`. Push or open a PR only when asked; never commit directly to main in
  multi-branch repos — branch first.
