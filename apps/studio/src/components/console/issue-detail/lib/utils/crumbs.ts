import type { Tone } from '@/components/shared/status'
import type { WhiskersEventCrumb, WhiskersEventDetail } from '@/integrations/whiskers'
import type { CrumbView } from '../types'
import { clockOf, errorInstantOf, offsetOf } from './moments'

const LEVEL_TONE = new Map<string, Tone>([
  ['fatal', 'error'],
  ['error', 'error'],
  ['warning', 'warning'],
  ['warn', 'warning'],
])

/** Info and below carry no color. Loggers disagree on the case, and on the name of a warning. */
export function toneOf(level: string): Tone {
  return LEVEL_TONE.get(level.toLowerCase()) ?? 'neutral'
}

/** An SDK logs a refused request at `info` like any other; the answer says how it went. */
function crumbTone({ level, message }: WhiskersEventCrumb): Tone {
  const tone = toneOf(level)
  if (tone !== 'neutral') return tone
  const status = Number(/ → (\d{3})$/.exec(message)?.[1] ?? 0)
  if (status >= 500) return 'error'
  return status >= 400 ? 'warning' : 'neutral'
}

export function crumbView(crumb: WhiskersEventCrumb, error: Date): CrumbView {
  return {
    category: crumb.category,
    message: crumb.message,
    tone: crumbTone(crumb),
    offset: offsetOf(crumb.timestamp, error),
    clock: clockOf(crumb.timestamp),
  }
}

/** The trail ends in the event itself, under its own level: a captured message is not an error. */
export function lastCrumbOf(event: WhiskersEventDetail): CrumbView {
  return {
    category: event.level,
    message: event.message,
    tone: toneOf(event.level),
    offset: '0ms',
    clock: clockOf(errorInstantOf(event)),
  }
}
