const FAILED_QUERY = 'Failed query: '
const QUERY_VALUES = '\nparams: '
/** Enough for any wrapper in use, and an end for errors that name each other as their cause. */
const MAX_CAUSES = 5

/** Drizzle ends the message of a failed query with the values it was given. */
function withoutQueryValues(text: string): string {
  const query = text.indexOf(FAILED_QUERY)
  const values = query < 0 ? -1 : text.indexOf(QUERY_VALUES, query)
  return values < 0 ? text : text.slice(0, values)
}

/**
 * What a log line says about an error. The values of a failed query can be a session's token or a
 * whole event: they stay out. Why it failed is only in its cause, so causes go in.
 */
export function describeError(error: unknown): unknown {
  if (typeof error === 'string') return withoutQueryValues(error)
  if (!(error instanceof Error)) return error
  const said = [String(error)]
  let { cause } = error
  while (cause instanceof Error && said.length <= MAX_CAUSES) {
    said.push(cause.message)
    cause = cause.cause
  }
  return said.map(withoutQueryValues).join('; cause: ')
}
