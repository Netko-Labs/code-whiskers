import { DAY_MS } from '../../../shared/time'
import { TREND_DAYS } from './constants'
import type { BucketRow } from './types'

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

/** Midnight UTC of the oldest of the trend's days; today is the last. */
export function trendStartOf(now: Date): Date {
  return new Date(startOfUtcDay(now).getTime() - (TREND_DAYS - 1) * DAY_MS)
}

/** Sparse `(bucket, count)` rows into a dense series; out-of-range buckets are dropped. */
export function denseSeries(length: number, rows: BucketRow[]): number[] {
  const series = new Array<number>(length).fill(0)
  for (const { bucket, count } of rows) {
    if (bucket >= 0 && bucket < length) series[bucket] = (series[bucket] ?? 0) + count
  }
  return series
}
