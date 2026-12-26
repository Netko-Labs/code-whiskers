# Observability

CodeWhiskers reports its own errors to a CodeWhiskers project, through the Sentry SDKs: studio's
server and browser, and the worker. Errors only. Everything is off until its variable is set:
without one no SDK starts and nothing is sent. The code is in `packages/shared/observability` (`.`
for the configuration, `./server`, `./client`).

## Turning it on

1. In the console, **New project** (`/console/projects/new`): name it, pick the platform **Bun** and
   copy the DSN, `https://<client key>@<studio host>/<project id>`. One project for all three is
   fine: an event carries a `service` tag (`studio` or `whiskers`), and one from the browser has
   none. A client key per app (the project's page → Client keys) lets you cut one off without the
   others.
2. Set the variables:

   | App | Variable | Value | Build variable |
   | --- | --- | --- | --- |
   | studio | `SENTRY_DSN` | the DSN | no |
   | studio | `VITE_SENTRY_DSN` | the DSN (browser; may equal `SENTRY_DSN`) | **yes**, and also runtime (the tunnel allow-list reads it) |
   | studio | `SENTRY_ENVIRONMENT` | only when not `production` (e.g. `staging`) | yes |
   | whiskers | `SENTRY_DSN` | the DSN | no |
   | whiskers | `SENTRY_ENVIRONMENT` | as above | no |

3. The release is `SENTRY_RELEASE`, else `SOURCE_COMMIT`, else `dev`; the environment
   `SENTRY_ENVIRONMENT`, else `production` or `development` by `NODE_ENV`. In Coolify turn on
   **Include Source Commit in Build**, so that the browser's events carry the release too.
4. Report each deploy with the line the project's page shows under **Deploys**, as a post-deployment
   command. Its version has to be the events' release, which is `SOURCE_COMMIT` here. The release
   then shows where it runs, and with a repository linked its commits.
5. Deploy, and look at `/api/health` on studio and `/health` on whiskers: both name `release` and
   `environment`. A production server without a DSN logs once that error reporting is off, and one
   with a malformed DSN logs that and counts it as unset. Neither keeps it from starting.

## What is reported

| Source | Where it is caught |
| --- | --- |
| studio `/api/*` | The error hook in `packages/studio/api/src/app.ts`: 5xx and what nobody expected |
| studio's MCP tools (`/api/mcp`) | The guard every tool is registered through, `packages/studio/service/src/mcp/guard.ts`, tagged with the tool. The agent reads that it failed, never the error |
| studio's server routes and rendering | The middleware in `apps/studio/src/start.ts`, sign-in and server functions included. Not redirects, pages that do not exist and requests whose tab was closed. A sign-in that breaks once GitHub sent the person back ends in a redirect: only the log has its reason |
| studio in the browser | The route boundaries (`defaultOnCatch`), the global handlers, and a query or mutation the server never answered (`ResponseError` marks the ones it did). Not a page animation that did not run, whatever the browser calls it |
| whiskers over HTTP | The error hook in `packages/whiskers/api/src/app.ts`: 5xx and what nobody expected |
| whiskers in the background | A review that failed and still mattered; a recomputed verdict, a mention or an agent's answer that failed; the loops for alerts, intake, reactions, retention, usage and the review queue; an issue that changed and a release's commits. Tagged with `task`; the review loops report once per outage |
| both servers | Uncaught exceptions and unhandled rejections, by the SDK's own handlers |

`reportError` reports the innermost `cause`, once per error: a wrapper's own message may carry what
a statement was given. The logs of both apps keep the same rule. A failed query is written with its
SQL and its causes, never with its values (`packages/shared/logger/src/describe-error.ts`), and
better-auth logs through ours.

In both logs an `error` line is a fault on our side, with the stack of what was thrown; GitHub's
refusal of a token or of the App is one. What a caller got wrong is a `warn` line, `request refused`,
with the path, the status and the reason, never with what was sent: a value the schema does not take,
a body that cannot be read or is over its limit, an address nothing answers. A project past
[what it may send](architecture.md#what-a-project-may-send) is one line a minute, however much comes.
So is what studio cannot hand to the worker, a push apart from an event and the first one at once:
`times` says how many it was.
The lines of studio's `[auth]` have the level better-auth gives them, and there a forged or outdated
sign-in is an `error` as well.

## Nothing reports itself

CodeWhiskers receives its own errors, so a fault in the ingest must never be sent into the ingest.

- `beforeSend` drops an event from an ingest path (`/api/:id/envelope|store|deploys`, `/otlp/*`,
  `/v1/projects/:id/test-event`). Studio also drops the paths it forwards (`/webhooks/*`, `/v1/*`)
  and `/api/monitor`.
- **Send a test event** uses no SDK and no network: the worker hands an event of its own
  (`environment` `test`, no release) to `ingestEvent`. It lands in Issues and does not count as the
  project's last event, because the console made it and not the app.
- The SDKs send no traces, logs, metrics, sessions or client reports, and add no headers to requests
  the servers make.
- A fault in the SDK never reaches the request or loop that reported. On shutdown each server gives
  it two seconds to send what is queued, last of all.

## The browser's way in

The browser posts to `/api/monitor` on studio's own origin. Studio forwards an envelope of up to 1
MiB to the DSNs in `SENTRY_DSN` and `VITE_SENTRY_DSN` and to no other, and answers 404 when neither
is set. A bundle built without `VITE_SENTRY_DSN` holds nothing of the SDK. With it, the SDK is a
file of its own, which the page waits for at most a second before it comes alive, so that an error
at the start is reported too.

## Tests

`bun run test` in `packages/shared/observability` runs the real SDKs against a sink in the same
process: off without a DSN, one event per error, the guards above, the tunnel's list and its limit.
