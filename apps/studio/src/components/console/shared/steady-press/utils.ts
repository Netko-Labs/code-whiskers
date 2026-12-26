import { TOAST_LONG_DURATION_MS } from '../../lib'
import { READING_MS } from './constants'
import type { Decidable, SeenStanding } from './types'

const NEVER = Number.NEGATIVE_INFINITY

export function firstSeen({ id, standing }: Pick<Decidable, 'id' | 'standing'>): SeenStanding {
  return { id, standing, changedAt: NEVER, decided: null }
}

/** What the reader decides is no surprise to them, nor is the way back: their Undo, or a refusal. */
const isOwnTurn = ({ standing, decided }: SeenStanding, next: string, at: number): boolean =>
  decided !== null &&
  at - decided.at < TOAST_LONG_DURATION_MS &&
  (decided.from === standing || decided.from === next)

export function seenNow(
  seen: SeenStanding,
  now: Pick<Decidable, 'id' | 'standing'>,
  at: number,
): SeenStanding {
  if (seen.id !== now.id) return firstSeen(now)
  if (seen.standing === now.standing) return seen
  return { ...seen, ...now, changedAt: isOwnTurn(seen, now.standing, at) ? NEVER : at }
}

export const isTooSoon = ({ changedAt }: SeenStanding, at: number): boolean =>
  at - changedAt < READING_MS

export const unchangedNote = ({ name, standing }: Omit<Decidable, 'id'>): string =>
  `${name} was not changed: it was ${standing} a moment ago.`
