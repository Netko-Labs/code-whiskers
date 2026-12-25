import { WRITE_PATIENCE_MS } from './constants'

const underWay = new Set<Promise<unknown>>()
let landed = 0

/** Sends a change this tab already shows, and lets the lists it changes know about it. */
export async function ownWrite<T>(write: Promise<T>): Promise<T> {
  underWay.add(write)
  try {
    return await write
  } finally {
    underWay.delete(write)
    landed += 1
  }
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Reads a list this tab's own writes change. An answer from before a write landed does not know it,
 * and showing it would bring back for a moment what somebody just put away: it is read again.
 */
export async function readPastOwnWrites<T>(read: () => Promise<T>): Promise<T> {
  const patientUntil = Date.now() + WRITE_PATIENCE_MS
  for (;;) {
    if (underWay.size > 0) {
      await Promise.race([Promise.allSettled(underWay), pause(patientUntil - Date.now())])
    }
    const landedBefore = landed
    const answer = await read()
    const isCurrent = underWay.size === 0 && landed === landedBefore
    if (isCurrent || Date.now() >= patientUntil) return answer
  }
}
