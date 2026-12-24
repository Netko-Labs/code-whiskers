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

export const PLATFORM_GROUPS = ['JavaScript', 'Server', 'Anything else'] as const

export const DEFAULT_PLATFORM = 'node' satisfies (typeof PLATFORM_IDS)[number]
export const TEST_ERROR_MESSAGE = 'CodeWhiskers test error'
/** Realtime flips the listener; this only covers a socket that is down. */
export const LISTEN_FALLBACK_MS = 8_000
export const TEST_EVENT_TITLE = 'CodeWhiskers test event — your DSN works'
/** Needs no encoding, unlike a bearer: OpenTelemetry reads header variables as URL-encoded. */
export const OTLP_KEY_HEADER = 'x-codewhiskers-key'
/** The worker reads OTLP as JSON only. */
export const PROTOBUF_ONLY_NOTE =
  'JavaScript, PHP and Go traces send JSON when told to, Python with the package opentelemetry-exporter-otlp-json-http. Java, .NET, Ruby and Go logs only send protobuf: put an OpenTelemetry Collector in front of them whose otlp_http exporter has encoding: json.'
