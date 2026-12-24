import { ACCESS_CACHE_MS } from './constants'
import type { AccessSnapshot, RecentAnswer } from './types'
import { maxAgeOf } from './utils'

const recent = new Map<number, RecentAnswer>()

export function recallAccess(accountId: number, isFresh: boolean): AccessSnapshot | null {
  const hit = recent.get(accountId)
  return hit && Date.now() - hit.at < maxAgeOf(hit, isFresh) ? hit.value : null
}

export function rememberAccess(accountId: number, answer: Omit<RecentAnswer, 'at'>): void {
  const at = Date.now()
  for (const [id, old] of recent) if (at - old.at > ACCESS_CACHE_MS) recent.delete(id)
  recent.set(accountId, { ...answer, at })
}

/** The App was installed or removed somewhere, so no answer from before that can be relied on. */
export const forgetAccess = (): void => recent.clear()
