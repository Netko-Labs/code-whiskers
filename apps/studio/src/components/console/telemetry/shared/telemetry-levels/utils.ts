import { TELEMETRY_LEVELS, type TelemetryLevel } from '@/integrations/whiskers'
import type { LevelBand } from './types'
import { LEVEL_BANDS } from './values'

export function isTelemetryLevel(value: unknown): value is TelemetryLevel {
  return TELEMETRY_LEVELS.some((level) => level === value)
}

export function levelBandOf(level: string): LevelBand {
  const lower = level.toLowerCase()
  if (lower === 'warning') return 'warn'
  return LEVEL_BANDS.find((band) => band.levels.some((one) => one === lower))?.key ?? 'info'
}

/** Most severe first, so the same set of levels is always the same URL. */
export function sortedLevels(levels: TelemetryLevel[]): TelemetryLevel[] {
  return TELEMETRY_LEVELS.filter((level) => levels.includes(level)).reverse()
}

/** The bands a filter lets through; not whole when it splits one, e.g. `level:fatal` alone. */
export function bandsOf(levels: TelemetryLevel[]): { bands: LevelBand[]; isWhole: boolean } {
  const touched = LEVEL_BANDS.filter((band) => band.levels.some((level) => levels.includes(level)))
  return {
    bands: touched.map((band) => band.key),
    isWhole: touched.every((band) => band.levels.every((level) => levels.includes(level))),
  }
}

/** Adds or removes a whole band; all four at once is the same as no filter. */
export function toggledBand(levels: TelemetryLevel[], key: LevelBand): TelemetryLevel[] {
  const band = LEVEL_BANDS.find((candidate) => candidate.key === key)
  if (!band) return levels
  const isOn = band.levels.every((level) => levels.includes(level))
  const next = isOn
    ? levels.filter((level) => !band.levels.includes(level))
    : [...levels, ...band.levels]
  const sorted = sortedLevels(next)
  return sorted.length === TELEMETRY_LEVELS.length ? [] : sorted
}

/** Only what went wrong is colored; everything else is written in the reader's ink. */
export function levelInk(level: string): string {
  const band = levelBandOf(level)
  if (band === 'error') return 'text-severity-error-ink'
  return band === 'warn' ? 'text-severity-warning-ink' : 'text-body'
}
