import type { WhiskersLog } from '@/integrations/whiskers'
import { RATE_UNITS, RESOURCE_NAMES } from './values'

export function nounFor(count: number | undefined, noun: string): string {
  return count === 1 ? noun : `${noun}s`
}

export function countOf(count: number, noun: string): string {
  return `${count.toLocaleString()} ${nounFor(count, noun)}`
}

/** A share in the fewest digits that stay true: one failure in ten thousand is not 0%. */
export function formatShare(part: number, whole: number): string {
  const share = whole > 0 ? part / whole : 0
  if (share === 0) return '0%'
  if (share < 0.001) return '<0.1%'
  if (share < 1 && share > 0.995) return '>99%'
  return `${(share * 100).toFixed(share < 0.1 ? 1 : 0)}%`
}

/** How often, in the shortest unit of time that still counts to one: 6.7 an hour, not 0.1 a minute. */
export function formatRate(count: number, windowMs: number): string {
  if (count === 0 || windowMs <= 0) {
    const covered = [...RATE_UNITS].reverse().find(({ ms }) => ms <= windowMs) ?? RATE_UNITS[0]
    return `0/${covered.label}`
  }
  const perMs = count / windowMs
  const unit = RATE_UNITS.find(({ ms }) => perMs * ms >= 1) ?? RATE_UNITS[2]
  const rate = perMs * unit.ms
  if (rate < 0.1) return `<0.1/${unit.label}`
  const shown = rate < 10 ? Math.round(rate * 10) / 10 : Math.round(rate)
  return `${shown.toLocaleString()}/${unit.label}`
}

/** The message, or what a line without one carries instead; nothing when it carries nothing. */
export function lineText({
  message,
  attributes,
}: Pick<WhiskersLog, 'message' | 'attributes'>): string | undefined {
  if (message.trim()) return message
  const carried = Object.entries(attributes).filter(([key]) => !RESOURCE_NAMES.test(key))
  if (carried.length === 0) return undefined
  return carried
    .map(([key, value]) => `${key}=${typeof value === 'string' ? value : JSON.stringify(value)}`)
    .join(' ')
}
