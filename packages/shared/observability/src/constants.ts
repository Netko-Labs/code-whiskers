export const DEFAULT_RELEASE = 'dev'

const OUT_OF_RANGE = 'The date is out of range'

/** What Postgres says, by SQLSTATE, to a value no column holds: whoever sent it has to change it. */
export const REFUSED_VALUES: Readonly<Record<string, string>> = {
  '22021': 'Text cannot hold a NUL character',
  '22007': OUT_OF_RANGE,
  '22008': OUT_OF_RANGE,
  '22009': OUT_OF_RANGE,
}

/** code-whiskers' own ingest surface, test event included: an event about it would loop back in. */
export const INGEST_PATHS: readonly RegExp[] = [
  /^\/api\/[^/]+\/(envelope|store|deploys)\/?$/,
  /^\/otlp\//,
  /^\/v1\/projects\/[^/]+\/test-event\/?$/,
]
