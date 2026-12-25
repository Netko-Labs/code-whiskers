import { ingestLimits } from '../limits'
import { COUNTED_AS, SIGNALS } from './constants'
import { countRefusal } from './refusals'
import type { Budget, Refusal, Signal } from './types'
import { leftOf, waitSecondsOf } from './utils'

/** Of projects that sent something lately, by their id. One that is missing here has all of it. */
const budgets: Record<Signal, Map<string, Budget>> = { errors: new Map(), telemetry: new Map() }

/**
 * Lets in what a project sends, or says how long to wait. An amount larger than what is left goes in
 * whole and is worked off afterwards: refused, a big batch would come back for ever. Without an
 * amount this only looks, for a door that has not read the body yet.
 */
export function admit(
  projectId: string,
  signal: Signal,
  amount = 0,
  now = performance.now(),
): Refusal | null {
  const perMinute = ingestLimits()[signal]
  const budget = budgets[signal].get(projectId)
  const left = budget ? leftOf(budget, perMinute, now) : perMinute
  if (left < 1) {
    countRefusal(projectId, signal)
    const waitSeconds = waitSecondsOf(left, perMinute)
    const limit = `${perMinute.toLocaleString('en')} ${COUNTED_AS[signal]} a minute`
    return {
      waitSeconds,
      error: `this project is over its limit of ${limit}; send this again in ${waitSeconds}s`,
    }
  }
  if (amount > 0) budgets[signal].set(projectId, { left: left - amount, at: now })
  return null
}

/** A budget that is full again is worth no memory. Returns how many are not. */
export function forgetFullBudgets(now = performance.now()): number {
  const limits = ingestLimits()
  for (const signal of SIGNALS) {
    for (const [projectId, budget] of budgets[signal]) {
      if (leftOf(budget, limits[signal], now) >= limits[signal]) budgets[signal].delete(projectId)
    }
  }
  return budgets.errors.size + budgets.telemetry.size
}
