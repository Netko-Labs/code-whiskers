import { AT_ONCE_MS, WRITE_PATIENCE_MS } from './constants'
import type { OwnWrite } from './types'

const underWay = new Set<OwnWrite>()
/** When this tab asked for what was refused, by what it was about. */
const refused = new Map<string, number>()
let landed = 0

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const settled = (writes: Iterable<OwnWrite>, patienceMs: number) =>
  Promise.race([Promise.allSettled(Array.from(writes, ({ answer }) => answer)), pause(patienceMs)])

/** Whether this tab still waits for an answer about it: until then the page is ahead of the server. */
export const isBeingWritten = (thing: string): boolean =>
  [...underWay].some(({ about }) => about.has(thing))

/** Whether this tab just asked for a change to it, and it was refused already. */
export const isJustRefused = (thing: string): boolean =>
  Date.now() - (refused.get(thing) ?? 0) < AT_ONCE_MS

/**
 * Sends a change this tab already shows, and lets the lists it changes know about it. Whatever is
 * under way about the same thing goes first: an Undo that overtook its change would lose to it.
 */
export async function ownWrite<T>(about: readonly string[], send: () => Promise<T>): Promise<T> {
  const before = [...underWay].filter((write) => about.some((thing) => write.about.has(thing)))
  const answer = before.length > 0 ? settled(before, WRITE_PATIENCE_MS).then(send) : send()
  const write = { about: new Set(about), answer }
  const askedAt = Date.now()
  underWay.add(write)
  try {
    return await answer
  } catch (error) {
    for (const thing of about) refused.set(thing, askedAt)
    throw error
  } finally {
    underWay.delete(write)
    landed += 1
  }
}

/**
 * Reads a list this tab's own writes change. An answer from before a write landed does not know it,
 * and showing it would bring back for a moment what somebody just put away: it is read again.
 */
export async function readPastOwnWrites<T>(read: () => Promise<T>): Promise<T> {
  const patientUntil = Date.now() + WRITE_PATIENCE_MS
  for (;;) {
    if (underWay.size > 0) await settled(underWay, patientUntil - Date.now())
    const landedBefore = landed
    const answer = await read()
    const isCurrent = underWay.size === 0 && landed === landedBefore
    if (isCurrent || Date.now() >= patientUntil) return answer
  }
}
