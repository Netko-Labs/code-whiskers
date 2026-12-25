import { MAX_TOUCHED_KEYS } from './constants'
import type { Touch } from './types'

/**
 * For hints like "last seen", written beside what they are about: nobody waits for one, a key gets
 * no more than one in `everyMs`, and a write that failed does not count.
 */
export function createTouch(everyMs: number): Touch {
  const touchedAt = new Map<string, number>()
  return (key, write) => {
    const now = Date.now()
    const last = touchedAt.get(key)
    if (last !== undefined && now - last < everyMs) return
    if (touchedAt.size >= MAX_TOUCHED_KEYS) touchedAt.clear()
    touchedAt.set(key, now)
    void write(new Date(now)).catch(() => touchedAt.delete(key))
  }
}
