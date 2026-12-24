import { createLogger } from '@code-whiskers/logger'
import { fetchPrHead, type PrRef } from '../github'
import { inTime } from '../in-time'
import { PUSH_ANSWER_MS, PUSH_CACHE_MS } from './constants'
import type { NewestPush } from './types'

const logger = createLogger('whiskers-review')
const recent = new Map<string, { at: number; push: Promise<NewestPush | null> }>()

async function askGithub(ref: PrRef, waitMs: number): Promise<NewestPush | null> {
  try {
    const head = await inTime(fetchPrHead(ref), waitMs)
    return { sha: head.sha, isOpen: head.state === 'open' }
  } catch (error) {
    logger.warn({ ...ref, err: String(error) }, 'GitHub did not name the newest push')
    return null
  }
}

/**
 * Asked every few seconds by each agent that waits, so one answer serves them all for a moment. Not
 * one from before `since`, when the newest review began: that may be the review of a newer push.
 */
export function pushOnGithub(
  ref: PrRef,
  since = new Date(0),
  waitMs = PUSH_ANSWER_MS,
): Promise<NewestPush | null> {
  const now = Date.now()
  for (const [key, { at }] of recent) if (now - at > PUSH_CACHE_MS) recent.delete(key)
  const key = `${ref.owner}/${ref.repo}#${ref.prNumber}`.toLowerCase()
  const known = recent.get(key)
  if (known && known.at >= since.getTime()) return known.push
  const push = askGithub(ref, waitMs)
  recent.set(key, { at: now, push })
  return push
}
