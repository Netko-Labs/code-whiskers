import type { LevelBandMeta } from './types'

/**
 * Loudest first, which is also bottom to top in a chart: errors sit on the axis where the eye lands.
 * Volume is one blue; only warnings and errors get a color of their own.
 */
export const LEVEL_BANDS: LevelBandMeta[] = [
  { key: 'error', label: 'Error', levels: ['fatal', 'error'], fill: 'bg-severity-error' },
  { key: 'warn', label: 'Warn', levels: ['warn'], fill: 'bg-severity-warning' },
  { key: 'info', label: 'Info', levels: ['info'], fill: 'bg-chart-1/50' },
  { key: 'debug', label: 'Debug', levels: ['debug', 'trace'], fill: 'bg-chart-1/25' },
]
