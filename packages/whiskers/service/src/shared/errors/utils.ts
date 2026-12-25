import type { HttpFailure } from './types'

/** For words somebody reads; a log line takes the error itself, and the logger adds what caused it. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** What a server answered the request that failed; undefined where none did. */
export function httpStatusOf(error: unknown): number | undefined {
  const { status, statusCode } = (error ?? {}) as HttpFailure
  return status ?? statusCode
}

/** GitHub does not have it: 422 is its answer to a sha or a comment that is not there. */
export function isNotFound(error: unknown): boolean {
  const status = httpStatusOf(error)
  return status === 404 || status === 422
}
