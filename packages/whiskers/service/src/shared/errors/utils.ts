/** For words somebody reads; a log line takes the error itself, and the logger adds what caused it. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
