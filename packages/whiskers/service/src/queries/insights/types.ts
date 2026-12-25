import type {
  Finding,
  HotspotPlace,
  Issue,
  LOG_PATTERN_SORTS,
  PullRequest,
  Review,
} from '@code-whiskers/whiskers-domain'
import type { LogFilter } from '../telemetry/types'

/** `isStanding`: it is of the newest review of its pull request. */
export type ListedFinding = Pick<
  Finding,
  'id' | 'reviewId' | 'file' | 'line' | 'severity' | 'title' | 'fingerprint'
> &
  Pick<Review, 'owner' | 'repo' | 'prNumber'> & { reviewedAt: Date; isStanding: boolean }

export interface Hotspot extends HotspotPlace {
  owners: string[]
  /** False until GitHub has said who owns what here: `owners` is empty then, and may not stay so. */
  isOwnerKnown: boolean
  findings: number
  critical: number
  high: number
  medium: number
  low: number
  pullRequests: number
  lastSeen: Date
}

export interface HotspotFindings extends HotspotPlace {
  total: number
  pullRequests: {
    number: number
    title: string | null
    /** Null when no pull request row exists, which only a review older than the table can have. */
    state: PullRequest['state'] | null
    reviewId: string
    findings: (Pick<Finding, 'id' | 'file' | 'line' | 'severity' | 'title'> & {
      /** Not fixed, nor dismissed in the console, nor closed with its pull request. */
      isOpen: boolean
    })[]
  }[]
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
    /** Since the beginning, unlike the counts beside it. */
    completedReviews: number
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
  /** The issue these lines only repeat; null when the log is the one place that tells of it. */
  issueId: string | null
}

/** A pattern while its lines are read, with everything they said, newest first. */
export interface LogGroup extends Omit<LogPattern, 'issueId'> {
  messages: Set<string>
}

export type KnownIssue = Pick<
  Issue,
  'id' | 'projectId' | 'title' | 'status' | 'resolvedAt' | 'resolvedInRelease'
>

export interface OwnerRule {
  pattern: string
  owners: string[]
}

export interface KnownOwners {
  rules: OwnerRule[] | null
  askAgainAt: number
}
