import type { LOG_PATTERN_SORTS } from '@code-whiskers/whiskers-domain'
import type { LogFilter } from '../telemetry/types'

export interface Hotspot {
  repository: string
  directory: string
  owners: string[]
  findings: number
  critical: number
  high: number
  medium: number
  low: number
  pullRequests: number
  lastSeen: Date
}

export interface StoreStats {
  table: string
  bytes: number
  rows: number
  isEstimate: boolean
  oldest: Date | null
}

export interface InstanceStats {
  telemetryRetentionDays: number
  errorEventRetentionDays: number
  databaseBytes: number
  stores: StoreStats[]
  activity: {
    reviews24h: number
    reviews7d: number
    failed7d: number
    inFlight: number
    medianReviewSeconds: number | null
    events24h: number
    events7d: number
  }
  reviewer: {
    model: string | null
    meteredReviews7d: number
    inputTokens7d: number
    outputTokens7d: number
    reasoningTokens7d: number
    /** What the providers that name a price asked for, or null when none did. */
    costUsd7d: number | null
    pricedReviews7d: number
    /** Null unless an agent reviewed. */
    turnsPerReview7d: number | null
  }
}

/** `recent` keeps the shapes seen last, `frequent` the ones with the most lines. */
export interface LogPatternFilter extends LogFilter {
  sort?: (typeof LOG_PATTERN_SORTS)[number]
}

export interface LogPattern {
  hash: string
  projectId: string
  service: string
  pattern: string
  count: number
  firstSeen: Date
  lastSeen: Date
  hourly: number[]
  samples: { timestamp: Date; level: string; message: string }[]
}

export interface OwnerRule {
  pattern: string
  owners: string[]
}
