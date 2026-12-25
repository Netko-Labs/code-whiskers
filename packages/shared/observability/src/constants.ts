export const DEFAULT_RELEASE = 'dev'

const OUT_OF_RANGE = 'The date is out of range'

/** What Postgres says, by SQLSTATE, to a value no column holds: whoever sent it has to change it. */
export const REFUSED_VALUES: Readonly<Record<string, string>> = {
  '22021': 'Text cannot hold a NUL character',
  '22007': OUT_OF_RANGE,
  '22008': OUT_OF_RANGE,
  '22009': OUT_OF_RANGE,
}

/** What Elysia's router refuses by itself, by the code of its error. */
export const REFUSED_REQUESTS: Readonly<Record<string, string>> = {
  'not-found': 'no such route',
  parse: 'the body could not be read',
}

/** Room for the choices a schema lists, and an end for a name somebody made up. */
export const REFUSAL_MAX = 200

/** code-whiskers' own ingest surface, test event included: an event about it would loop back in. */
export const INGEST_PATHS: readonly RegExp[] = [
  /^\/api\/[^/]+\/(envelope|store|deploys)\/?$/,
  /^\/otlp\//,
  /^\/v1\/projects\/[^/]+\/test-event\/?$/,
]
