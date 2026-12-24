import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { busyWith } from '../../shared/busy'
import type { PrRef } from '../github'
import { MAX_RETRY_DELAY_MS, RETRY_DELAY_MS, RETRY_FOR_MS } from './constants'
import { recomputeReview } from './recompute'
import type { Recomputed } from './types'

const logger = createLogger('whiskers-review')
const running = new Map<string, Promise<Recomputed>>()
const waiting = new Map<string, Promise<Recomputed>>()
const retrying = new Set<string>()

const keyOf = (ref: PrRef) => `${ref.owner}/${ref.repo}#${ref.prNumber}`.toLowerCase()

async function attempt(ref: PrRef): Promise<Recomputed> {
  try {
    return await recomputeReview(ref)
  } catch (error) {
    logger.error(
      { ...ref, err: error instanceof Error ? error.message : String(error) },
      'recompute crashed',
    )
    reportError(error, { tags: { task: 'recompute', repo: `${ref.owner}/${ref.repo}` } })
    return { state: 'unreachable' }
  }
}

/**
 * One recompute per pull request at a time. Whoever asks while one runs shares the next: the one
 * under way may have read the threads before their decision.
 */
function inTurn(ref: PrRef): Promise<Recomputed> {
  const key = keyOf(ref)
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

const isWorthAsking = ({ state }: Recomputed) => state === 'running' || state === 'unreachable'

async function keepTrying(ref: PrRef, outcome: Recomputed): Promise<void> {
  const key = keyOf(ref)
  if (retrying.has(key)) return
  retrying.add(key)
  let { state } = outcome
  logger.info({ ...ref, state }, 'a decision is tried again soon')
  try {
    let delay = RETRY_DELAY_MS
    let waited = 0
    while (waited < RETRY_FOR_MS) {
      await Bun.sleep(delay)
      waited += delay
      const latest = await inTurn(ref)
      if (!isWorthAsking(latest)) return
      state = latest.state
      delay = Math.min(delay * 2, MAX_RETRY_DELAY_MS)
    }
    logger.warn({ ...ref, state }, 'a decision waits for the next review')
  } finally {
    retrying.delete(key)
  }
}

/**
 * Somebody answered, dismissed or opened a finding again. Answers what that changes now; when a
 * review is running or GitHub is silent it is tried again on its own. Never throws.
 */
export async function applyDecision(ref: PrRef): Promise<Recomputed> {
  const outcome = await inTurn(ref)
  if (isWorthAsking(outcome)) void keepTrying(ref, outcome)
  return outcome
}
