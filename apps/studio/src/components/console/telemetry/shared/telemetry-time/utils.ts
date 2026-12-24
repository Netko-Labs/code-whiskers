import type { WindowSpec } from '@/integrations/whiskers'
import { formatWindow } from './format'
import type { RangeKey, RangePreset, RangeSearch } from './types'
import { DAY_MS, LAST_EPOCH_MS, RANGE_PRESETS } from './values'

const MAX_TEXT = 200

/**
 * A trimmed, bounded string from a URL value. The router JSON-parses search values, so a typed
 * `500` arrives as a number and is read back as text.
 */
export function searchText(value: unknown): string | undefined {
  const text = typeof value === 'number' && Number.isFinite(value) ? String(value) : value
  return typeof text === 'string' && text.trim() ? text.trim().slice(0, MAX_TEXT) : undefined
}

export function searchNumber(value: unknown): number | undefined {
  const number = typeof value === 'string' ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) && number > 0 ? number : undefined
}

export function presetOf(key: RangeKey): RangePreset {
  return RANGE_PRESETS.find((preset) => preset.key === key) ?? (RANGE_PRESETS[1] as RangePreset)
}

/** Whatever reaches further back than telemetry is kept would only show what a shorter one does. */
export function presetsWithin(retentionDays: number): RangePreset[] {
  return RANGE_PRESETS.filter((preset) => preset.ms <= Math.max(retentionDays, 1) * DAY_MS)
}

/**
 * An exact window needs both ends in order; half of one is dropped rather than guessed. Every key is
 * named, dropped or not: the router lays a parsed search over the raw one, which shows through gaps.
 */
export function parseRangeSearch(input: Record<string, unknown>): RangeSearch {
  const from = searchNumber(input.from)
  const to = searchNumber(input.to)
  const isWindow = !!from && !!to && from < to && to <= LAST_EPOCH_MS
  return {
    range: RANGE_PRESETS.find((preset) => preset.key === input.range)?.key,
    from: isWindow ? Math.round(from) : undefined,
    to: isWindow ? Math.round(to) : undefined,
  }
}

export function isPinned(search: RangeSearch): boolean {
  return search.from !== undefined && search.to !== undefined
}

/** What the queries read: a preset slides with now, a pinned window stays where it was put. */
export function windowSpecOf(search: RangeSearch, fallback: RangeKey): WindowSpec {
  if (search.from !== undefined && search.to !== undefined) {
    return { from: search.from, to: search.to }
  }
  return { sinceMs: presetOf(search.range ?? fallback).ms }
}

/** The same window as concrete bounds, for links that must land on exactly this slice. */
export function boundsOf(search: RangeSearch, fallback: RangeKey, now = Date.now()) {
  const spec = windowSpecOf(search, fallback)
  return 'sinceMs' in spec ? { from: now - spec.sinceMs, to: now } : spec
}

export function rangeLabel(search: RangeSearch, fallback: RangeKey): string {
  if (search.from === undefined || search.to === undefined) {
    return presetOf(search.range ?? fallback).label
  }
  return formatWindow(new Date(search.from), new Date(search.to))
}

/** The shortest preset that reaches back to `at`; none when it is already gone. */
export function presetReaching(
  at: Date,
  retentionDays: number,
  now = Date.now(),
): RangePreset | undefined {
  return presetsWithin(retentionDays).find((preset) => now - at.getTime() < preset.ms)
}
