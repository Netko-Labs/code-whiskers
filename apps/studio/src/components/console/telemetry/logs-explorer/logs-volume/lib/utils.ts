import { countOf, formatInteger } from '@/components/shared/stats'
import type { WhiskersLogVolume, WhiskersVolumeBucket } from '@/integrations/whiskers'
import { LEVEL_BANDS, type LevelBand } from '../../../shared/telemetry-levels'
import { type BarSegment, NO_COLUMNS, type TimeColumns } from '../../../shared/time-chart'
import { bandTotals } from '../../lib'

export function volumeColumns(volume: WhiskersLogVolume | undefined): TimeColumns {
  if (!volume) return NO_COLUMNS
  return { from: volume.from.getTime(), stepMs: volume.stepMs, count: volume.buckets.length }
}

function linesIn(bucket: WhiskersVolumeBucket): number {
  return LEVEL_BANDS.reduce((sum, { key }) => sum + bucket[key], 0)
}

export function peakOf(buckets: WhiskersVolumeBucket[]): number {
  return Math.max(0, ...buckets.map(linesIn))
}

/** Stacked by level, loudest on the axis; what the filter leaves out stays as a shadow. */
export function volumeBars(buckets: WhiskersVolumeBucket[], bands: LevelBand[]): BarSegment[][] {
  return buckets.map((bucket) =>
    LEVEL_BANDS.map(({ key, fill }) => ({
      key,
      value: bucket[key],
      className: bands.length === 0 || bands.includes(key) ? fill : `${fill} opacity-25`,
    })),
  )
}

/** "132 lines: 12 errors, 3 warnings, 117 info". */
export function describeVolume(buckets: WhiskersVolumeBucket[]): string {
  const { error, warn, info, debug } = bandTotals(buckets)
  const total = error + warn + info + debug
  if (total === 0) return 'no lines'
  const parts = [
    error > 0 && countOf(error, 'error'),
    warn > 0 && countOf(warn, 'warning'),
    info > 0 && `${formatInteger(info)} info`,
    debug > 0 && `${formatInteger(debug)} debug`,
  ].filter(Boolean)
  return `${countOf(total, 'line')}: ${parts.join(', ')}`
}
