/** SQLSTATE of a byte sequence the encoding does not know: what Postgres says to a NUL in a text. */
const INVALID_BYTE_SEQUENCE = '22021'

/** Drizzle keeps the driver's error as the cause of its own. */
export function isUnstorableText(error: unknown): boolean {
  const cause = error instanceof Error ? error.cause : null
  return cause instanceof Error && Reflect.get(cause, 'errno') === INVALID_BYTE_SEQUENCE
}
