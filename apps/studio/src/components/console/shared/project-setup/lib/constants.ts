export const PLATFORM_IDS = [
  'node',
  'bun',
  'browser',
  'react',
  'nextjs',
  'tanstack-start',
  'python',
  'go',
  'ruby',
  'php',
  'java',
  'dotnet',
  'sentry',
  'otlp',
] as const

export const DEFAULT_PLATFORM = 'node' satisfies (typeof PLATFORM_IDS)[number]
export const TEST_ERROR_MESSAGE = 'CodeWhiskers test error'
export const TEST_LOG_MESSAGE = 'CodeWhiskers test log'
/** Needs no encoding, unlike a bearer: OpenTelemetry reads header variables as URL-encoded. */
export const OTLP_KEY_HEADER = 'x-codewhiskers-key'
/** The worker reads OTLP as JSON only, and Python takes a JSON exporter by its name alone. */
export const PROTOBUF_ONLY_NOTE =
  'JavaScript, PHP and Go traces send JSON when told to. Python does with the package `opentelemetry-exporter-otlp-json-http` and with `OTEL_TRACES_EXPORTER` and `OTEL_LOGS_EXPORTER` set to `otlp_json_http`. Java, .NET, Ruby and Go logs only send protobuf: put an OpenTelemetry Collector in front of them whose `otlp_http` exporter has `encoding: json`.'
export const NEXT_ERROR_PAGE_NOTE =
  'An `error.tsx` or `global-error.tsx` keeps what broke in the browser to itself. Put this into each: `useEffect(() => { if (!error.digest) Sentry.captureException(error) }, [error])`. One with a digest came from the server, which has reported it.'
export const REPEATS_NOTE =
  'The SDK leaves out an error that equals the one before. While one thing stays broken its issue stops counting, and resolved it stays resolved. To send each: `integrations: (all) => all.filter(({ name }) => name !== "Dedupe")`.'
/** Of every language's Sentry SDK beside OpenTelemetry. */
export const TRACE_LINK_DOCS_URL = 'https://docs.sentry.io/concepts/otlp/sentry-with-otel/'
/** Realtime closes the ring; this only covers a socket that is down. */
export const ARRIVAL_FALLBACK_MS = 8_000
/** The title the worker gives the event it makes for "Send a test event". */
export const TEST_EVENT_TITLE = 'CodeWhiskers test event — your DSN works'
/** Where a project's page lists its client keys. */
export const KEYS_ANCHOR = 'keys'
