import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { dropStackLook } from '../../mutations'
import { busyWith } from '../../shared/busy'
import { keyOfPull, type PrRef } from '../github'
import { MAX_RETRY_DELAY_MS, RETRY_DELAY_MS, RETRY_FOR_MS } from './constants'
import { recomputeReview } from './recompute'
import type { Recomputed } from './types'

const logger = createLogger('whiskers-review')
/** Pull requests with a decision that only their next review can count. */
const leftToNext = new Set<string>()
const running = new Map<string, Promise<Recomputed>>()
const waiting = new Map<string, Promise<Recomputed>>()
/** Decisions that are tried again, each with what ends the wait for that. */
const retrying = new Map<string, () => void>()

const isWorthAsking = ({ state }: Recomputed) => state === 'running' || state === 'unreachable'

async function attempt(ref: PrRef): Promise<Recomputed> {
  const startedAt = new Date()
  try {
    const outcome = await recomputeReview(ref)
    if (!isWorthAsking(outcome)) await dropStackLook(ref, startedAt)
    return outcome
  } catch (error) {
    logger.error({ ...ref, err: error }, 'recompute crashed')
    reportError(error, { tags: { task: 'recompute', repo: `${ref.owner}/${ref.repo}` } })
    return { state: 'unreachable' }
  }
}

/**
 * One recompute per pull request at a time. Whoever asks while one runs shares the next: the one
 * under way may have read the threads before their decision.
 */
function inTurn(ref: PrRef): Promise<Recomputed> {
  const key = keyOfPull(ref)
  const next = waiting.get(key)
  if (next) return next
  const start = () => {
    waiting.delete(key)
    const turn = busyWith(attempt(ref)).finally(() => {
      if (running.get(key) === turn) running.delete(key)
    })
    running.set(key, turn)
    return turn
  }
  const current = running.get(key)
  if (!current) return start()
  const turn = current.then(start)
  waiting.set(key, turn)
  return turn
}

async function keepTrying(ref: PrRef, outcome: Recomputed): Promise<void> {
  const key = keyOfPull(ref)
  if (retrying.has(key)) return
  let woken = Promise.withResolvers<void>()
  const wake = () => woken.resolve()
  retrying.set(key, wake)
  let { state } = outcome
  logger.info({ ...ref, state }, 'a decision is tried again soon')
  try {
    let delay = RETRY_DELAY_MS
    let waited = 0
    while (waited < RETRY_FOR_MS) {
      await Promise.race([Bun.sleep(delay), woken.promise])
      if (retrying.get(key) !== wake) return
      // Renewed before looking: the review may end while this looks.
      woken = Promise.withResolvers()
      waited += delay
      const latest = await count(ref)
      if (!isWorthAsking(latest)) return
      state = latest.state
      delay = Math.min(delay * 2, MAX_RETRY_DELAY_MS)
    }
    logger.warn({ ...ref, state }, 'a decision waits for the next review')
  } finally {
    if (retrying.get(key) === wake) retrying.delete(key)
  }
}

/** No decision waits to be tried again, as when the process starts. */
export function forgetDecisions(): void {
  const wakes = [...retrying.values()]
  retrying.clear()
  leftToNext.clear()
  for (const wake of wakes) wake()
}

/** A review counts what was decided before it, and leaves the conversations as they are. */
async function count(ref: PrRef): Promise<Recomputed> {
  const outcome = await inTurn(ref)
  if (outcome.state === 'moved' || outcome.state === 'replaced') leftToNext.add(keyOfPull(ref))
  return outcome
}

/**
 * A review has ended, and a decision may have waited for that. Until it is counted the verdict that
 * just went out stands, and an agent merges on it within seconds.
 */
export function tryAgainNow(ref: PrRef): void {
  const key = keyOfPull(ref)
  retrying.get(key)?.()
  if (leftToNext.delete(key)) void applyDecision(ref)
}

/**
 * Somebody answered, dismissed or opened a finding again. Answers what that changes now; when a
 * review is running or GitHub is silent it is tried again on its own. Never throws.
 */
export async function applyDecision(ref: PrRef): Promise<Recomputed> {
  const outcome = await count(ref)
  if (isWorthAsking(outcome)) void keepTrying(ref, outcome)
  return outcome
}
