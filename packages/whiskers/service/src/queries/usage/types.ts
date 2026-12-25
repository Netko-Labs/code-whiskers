import type { IngestLimits } from '../../limits'

/** Rows stored on one UTC day; null when that day was never counted, which is not zero. */
export interface UsageEntry {
  day: string
  events: number | null
  logs: number | null
  spans: number | null
  reviews: number | null
  /** Null too when a review of that day has no price: a sum of the rest would pass for all of it. */
  costUsd: number | null
}

/** Requests turned away on a UTC day, and what the project may send in a minute now. */
export interface RefusedToday {
  errors: number
  telemetry: number
  perMinute: IngestLimits
}
