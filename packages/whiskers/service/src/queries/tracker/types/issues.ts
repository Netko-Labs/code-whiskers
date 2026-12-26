import type {
  Event,
  ISSUE_BADGES,
  Issue,
  IssueListQuery,
  IssueTransition,
} from '@code-whiskers/whiskers-domain'

export type IssueBadge = (typeof ISSUE_BADGES)[number]

export interface BadgeInput {
  fingerprint: string
  firstSeen: Date
  status: string
  regressedAt: Date | null
  lastHourEvents: number
  previousWeekEvents: number
}

export interface IssueStats {
  trend: number[]
  lastHourEvents: number
  previousWeekEvents: number
}

export type IssueRow = Issue & {
  firstRelease: string | null
  /** What ran when it came back; null when it never did, or its events are gone or name none. */
  regressedRelease: string | null
  badges: IssueBadge[]
  lastHourEvents: number
  /**
   * Back because an archive ran out. Apart from `badges`: a console opened before this one existed
   * refuses a whole list over a badge it does not know.
   */
  isReturned: boolean
  /** Daily event counts, oldest first, today last. */
  trend: number[]
}

export interface IssuePage {
  issues: IssueRow[]
  nextCursor: string | null
  total: number
}

export interface NamedCount {
  name: string
  count: number
}

export interface ReleaseCount extends NamedCount {
  firstSeen: Date
}

export interface TagDistribution {
  key: string
  values: { value: string; count: number }[]
}

export interface HistogramBucket {
  bucket: Date
  count: number
}

export interface IssueDetail {
  issue: IssueRow
  environments: NamedCount[]
  releases: ReleaseCount[]
  tags: TagDistribution[]
  histogram: HistogramBucket[]
}

export interface IssueFilter {
  query: IssueListQuery
  projectIds?: string[]
  ids?: string[]
}

/** `at` is when the event arrived that it came back on, or when its snooze was over. */
export type Reopening = { issueId: string; kind: IssueTransition; at: Date }

/** An event, or the issue itself once retention has taken its last one. */
export type ReopeningCause = Omit<Event, 'id' | 'eventId' | 'payload' | 'userKey'> & {
  id: string | null
}

export type RaisedIn = {
  path: string
  function: string | null
}

export type RepositoryIssue = {
  id: string
  title: string
  culprit: string
  raisedIn: RaisedIn | null
  eventCount: number
  userCount: number
  lastSeen: Date
  regressedAt: Date | null
}
