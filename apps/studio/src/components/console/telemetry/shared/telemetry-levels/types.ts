import type { TelemetryLevel } from '@/integrations/whiskers'

/** The four kinds of line a chart tells apart; each covers one or two levels. */
export type LevelBand = 'error' | 'warn' | 'info' | 'debug'

export type LevelBandMeta = {
  key: LevelBand
  label: string
  levels: TelemetryLevel[]
  /** Its mark in a chart. */
  fill: string
}
