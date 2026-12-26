import { ALERT_LEVEL_ALIASES, ALERT_LEVELS } from '@code-whiskers/whiskers-domain'
import { DAY_MS } from '../shared/time'
import { clip } from '../shared/words'
import { UNTITLED_EVENT } from '../tracker'
import {
  ALERT_INTERVAL_MS,
  ALERT_LOOKBACK_MS,
  ALERT_MAX_FIRINGS,
  ALERT_OVERLAP_MS,
  ALERT_TEXT_MAX,
} from './constants'
import type {
  AlertCondition,
  AlertFiring,
  AlertLevel,
  AlertNews,
  AlertRule,
  PreviewBucket,
  PreviewFiring,
} from './types'

/** Every stored spelling at or above `min`, for an `IN (…)` filter; null means no floor. */
export function levelsAtLeast(min: AlertLevel | null): string[] | null {
  if (!min) return null
  const levels: string[] = ALERT_LEVELS.slice(ALERT_LEVELS.indexOf(min))
  const aliases = Object.entries(ALERT_LEVEL_ALIASES)
    .filter(([, canonical]) => levels.includes(canonical))
    .map(([alias]) => alias)
  return [...levels, ...aliases]
}

/** Event triggers resume where the last pass stopped, a little early, never too far back. */
export function cursorFor(rule: Pick<AlertRule, 'lastEvaluatedAt'>, now: Date): Date {
  const floor = now.getTime() - ALERT_LOOKBACK_MS
  const last = rule.lastEvaluatedAt ? new Date(rule.lastEvaluatedAt).getTime() : floor
  return new Date(Math.max(floor, last - ALERT_OVERLAP_MS))
}

/** What is as old as this may be out of sight for the next pass, even if that comes a minute late. */
export const lastCallAt = (now: Date): number =>
  now.getTime() - ALERT_LOOKBACK_MS + 2 * ALERT_INTERVAL_MS

/**
 * Read one extra row to detect a backlog. Keep a split millisecond for the next pass unless it
 * fills this one by itself, in which case a time cursor has to leave the excess behind.
 */
export async function capPass<Row extends { at: Date }>(
  rows: Row[],
  firingOf: (row: Row) => AlertFiring | Promise<AlertFiring>,
): Promise<AlertNews> {
  const shown = rows.slice(0, ALERT_MAX_FIRINGS)
  const last = shown.at(-1)?.at
  const next = rows[ALERT_MAX_FIRINGS]?.at
  let through = null
  if (last && next) {
    const split = last.getTime() === next.getTime() && shown[0] && shown[0].at < last
    through = split ? new Date(last.getTime() - 1) : last
  }
  const firings = await Promise.all(
    shown.map(async (row) => ({ at: row.at, firing: await firingOf(row) })),
  )
  return { firings, through }
}

/** Studio's throttle, oldest first: one alert per subject and interval, across all triggers. */
export function throttledFirings(
  matches: PreviewFiring[],
  intervalMinutes: number,
): PreviewFiring[] {
  const lastByRef = new Map<string, number>()
  const fired: PreviewFiring[] = []
  for (const match of [...matches].sort((a, b) => a.at.getTime() - b.at.getTime())) {
    const last = lastByRef.get(match.ref)
    const at = match.at.getTime()
    if (last !== undefined && at - last < intervalMinutes * 60_000) continue
    lastByRef.set(match.ref, at)
    fired.push(match)
  }
  return fired
}

/** Counts per day, oldest day first, the last entry ending at `now`. */
export function dayCounts(dates: Date[], now: Date, days: number): number[] {
  const counts = new Array<number>(days).fill(0)
  for (const date of dates) {
    const age = Math.floor((now.getTime() - date.getTime()) / DAY_MS)
    if (age >= 0 && age < days) counts[days - 1 - age] = (counts[days - 1 - age] ?? 0) + 1
  }
  return counts
}

/** Volume and firings on one clock, the last bucket ending at `until`. */
export function historyBuckets(
  volumes: Map<number, number>,
  firings: Pick<PreviewFiring, 'at'>[],
  since: Date,
  stepMs: number,
  length: number,
): PreviewBucket[] {
  const buckets = Array.from({ length }, (_, index) => ({
    at: new Date(since.getTime() + index * stepMs),
    volume: volumes.get(index) ?? 0,
    firings: 0,
  }))
  for (const { at } of firings) {
    const bucket = buckets[Math.floor((at.getTime() - since.getTime()) / stepMs)]
    if (bucket) bucket.firings += 1
  }
  return buckets
}

/** Without a filter on the event itself, an issue is new when it is first seen anywhere. */
export function hasEventFilter(condition: AlertCondition): boolean {
  return Boolean(condition.environment || condition.release || condition.minLevel)
}

/**
 * What happened, then where: a long message gives way so the details below it survive. A culprit
 * whose function has no name ends in a colon, or in the `?` a JavaScript SDK sends for one.
 */
export function alertText(message: string, ...details: (string | null | undefined)[]): string {
  const tail = details
    .filter((detail) => detail?.trim())
    .map((detail) => `\n${clip(detail?.replace(/:\??$/, '') ?? '', ALERT_TEXT_MAX / 4)}`)
    .join('')
  return `${clip(message.trim() || UNTITLED_EVENT, ALERT_TEXT_MAX - tail.length)}${tail}`
}

/** Where an event happened, when the event says so: "production · checkout@4.12.1". */
export function placeOf(event: { environment: string | null; release: string | null }) {
  return [event.environment, event.release].filter(Boolean).join(' · ')
}
