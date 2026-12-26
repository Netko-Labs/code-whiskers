import type { ALERT_LEVELS, ALERT_TRIGGERS, LoopVerdict } from '@code-whiskers/whiskers-domain'
import type { SQL } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'

export type AlertTrigger = (typeof ALERT_TRIGGERS)[number]
export type AlertLevel = (typeof ALERT_LEVELS)[number]
export type AlertSubjectKind = 'issue' | 'review' | 'project'
/** Where the loop can leave a pull request that someone wants to hear about. */
export type LoopTrigger = Extract<AlertTrigger, 'needs_human' | 'mergeable'>
export type ReviewOutcomeTrigger = Extract<AlertTrigger, 'review_failed' | 'blocking_review'>
export type RateTrigger = Extract<AlertTrigger, 'issue_frequency' | 'error_rate'>

/** The part of a rule that decides whether it holds; a studio draft has the same shape. */
export interface AlertCondition {
  triggers: AlertTrigger[]
  projectIds: string[]
  environment: string | null
  minLevel: AlertLevel | null
  release: string | null
  threshold: number
  windowMinutes: number
  actionIntervalMinutes: number
  /** Lowercased installation login: with no project filter, only projects linked to its repos. */
  owner: string
  /** GitHub's ids of that account and of the App's installation in it. An older studio sends none. */
  ownerId?: number | null
  installationId?: number | null
}

/** As studio's `/api/internal/alert-rules` serves it (dates arrive as strings). */
export interface AlertRule extends AlertCondition {
  id: string
  name: string
  state: 'armed' | 'firing' | 'muted' | 'waiting'
  lastEvaluatedAt: string | null
}

export interface AlertFiring {
  title: string
  text: string
  path: string
  trigger: AlertTrigger
  subject: { kind: AlertSubjectKind; ref: string }
  projectId: string | null
}

/** What happened since the cursor, as much of it as one pass sends, and where the next resumes. */
export interface AlertNews {
  firings: { at: Date; firing: AlertFiring }[]
  through: Date | null
}

export interface AlertEvaluation {
  firings: AlertFiring[]
  /** A rate condition holds right now: the rule shows as firing until it stops. */
  isActive: boolean
  /** Where event triggers resume next pass; earlier than now when a pass hit its cap. */
  cursor: Date
}

export interface ReviewRow {
  id: string
  at: Date
  owner: string
  repo: string
  prNumber: number
  title: string | null
  summary: string | null
  round: number | null
  loopVerdict: LoopVerdict | null
  unreadFiles: string[]
}

/** Half-open at the start: `since` was already read, `until` was not. */
export interface TimeRange {
  since: Date
  until: Date
}

/** What a rule can ask of an event, under whatever name a query reads it. */
export type EventColumns = Record<'environment' | 'release' | 'level', AnyPgColumn>

/** Which events count beside what the rule asks of them, and of which issues. */
export interface MatchLimits {
  events?: (SQL | undefined)[]
  issues?: (SQL | undefined)[]
}

export interface PreviewFiring {
  at: Date
  kind: AlertSubjectKind
  ref: string
  /** The same issue may have been new that week too, and then it is listed twice. */
  isReturn?: true
}

export interface PreviewBucket {
  at: Date
  /** Matching events, or finished reviews: what the rule reads. */
  volume: number
  firings: number
}

export interface PreviewHistory {
  unit: 'events' | 'reviews'
  stepMs: number
  buckets: PreviewBucket[]
}

export interface PreviewExample extends PreviewFiring {
  title: string
}

export interface AlertPreviewResult {
  count: number
  days: number[]
  isCapped: boolean
  history: PreviewHistory
  /** The busiest window of a rate trigger, so a threshold can be picked against it. */
  peak: number | null
  /** The last few it would have sent, newest first. */
  recent: PreviewExample[]
}
