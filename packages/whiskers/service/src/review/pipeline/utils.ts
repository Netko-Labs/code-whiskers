import { createLogger } from '@code-whiskers/logger'

const logger = createLogger('whiskers-review')

/** A review goes on without what it could not fetch, and the log says what that was. */
export function warnWithout<T>(what: string, fallback: T) {
  return (error: unknown): T => {
    logger.warn(
      { err: error instanceof Error ? error.message : String(error) },
      `${what} unavailable`,
    )
    return fallback
  }
}
