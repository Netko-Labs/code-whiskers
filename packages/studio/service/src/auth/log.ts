import { createLogger, describeError } from '@code-whiskers/logger'
import type { BetterAuthOptions } from 'better-auth'

const ours = createLogger('auth')

/** It gives an error on its own, as its message alone, or inside what it says about it. */
function describePart(part: unknown): unknown {
  if (typeof part !== 'object' || part === null || part instanceof Error) return describeError(part)
  return Object.fromEntries(
    Object.entries(part).map(([name, value]) => [name, describeError(value)]),
  )
}

/** For better-auth, whose own logger prints errors whole, with the values of a failed query. */
export const logger: BetterAuthOptions['logger'] = {
  log: (level, ...said: unknown[]) => {
    const err = said.find((part) => part instanceof Error)
    const [message = 'failed', ...about] = said.filter((part) => part !== err).map(describePart)
    ours[level]({ err, ...(about.length > 0 && { about }) }, String(message))
  },
}
