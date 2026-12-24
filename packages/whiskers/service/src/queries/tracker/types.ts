import type {
  ISSUE_BADGES,
  Issue,
  IssueListQuery,
  OverviewRange,
  Project,
  ProjectKey,
} from '@code-whiskers/whiskers-domain'

export interface EventFrame {
  file: string
  function: string
  line: number | null
  column: number | null
  isInApp: boolean
  context: string | null
}

export interface EventCrumb {
  timestamp: string | null
  category: string
  level: string
  message: string
}

export interface EventLogLine {
  timestamp: Date
  level: string
  service: string
  message: string
}

export interface EventDetail {
  receivedAt: Date
  level: string
  message: string
  environment: string | null
  release: string | null
  traceId: string | null
  frames: EventFrame[]
  breadcrumbs: EventCrumb[]
  tags: Record<string, string>
  request: { method: string | null; url: string | null } | null
  logs: EventLogLine[]
}

export interface IssueEventDetail extends EventDetail {
  /** Our row id — what `/v1/issues/:id/events/:eventId` takes. */
  id: string
  /** The SDK's own event id. */
  eventId: string | null
  /** The next older event of the issue. */
  prevId: string | null
  /** The next newer event of the issue. */
  nextId: string | null
}

export type IssueBadge = (typeof ISSUE_BADGES)[number]

export interface Cursor {
  value: string | number
  id: string
}

export interface BadgeInput {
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
  badges: IssueBadge[]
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

export interface IssueEventSummary {
  id: string
  eventId: string | null
  receivedAt: Date
  level: string
  message: string
  environment: string | null
  release: string | null
}

export interface IssueEventPage {
  events: IssueEventSummary[]
  nextCursor: string | null
}

export interface IssueFilter {
  query: IssueListQuery
  projectIds?: string[]
  ids?: string[]
}

export type ProjectSummary = Pick<Project, 'id' | 'name' | 'repository' | 'createdAt'> & {
  keys: ProjectKey[]
  issues: number
  lastEventAt: Date | null
}

export interface OverviewWindow {
  /** Aligned to `stepMs` so buckets hold still between refetches. */
  start: Date
  stepMs: number
  length: number
}

export interface OverviewScope {
  range: OverviewRange
  /** Minutes west of UTC, as `getTimezoneOffset()` reports them. */
  offset?: number
  projectIds?: string[]
  repository?: string
}

export interface OverviewBucket {
  bucket: Date
  events: number
  /** Of `events`: those of an open issue that first showed up, or came back, in this bucket. */
  newEvents: number
  newIssues: number
  regressions: number
  /** All of them; `deploys` lists the newest only. */
  deployCount: number
  /** By when they finished, without the ones a newer push overtook. */
  reviews: number
  /** Asked for changes. */
  blockingReviews: number
  failedReviews: number
}

export interface OverviewDeploy {
  id: string
  projectId: string
  version: string
  environment: string
  deployedAt: Date
}

export type OverviewCount = Exclude<keyof OverviewBucket, 'bucket'>

export type OverviewTotals = Record<OverviewCount, number> & { unresolved: number }

export interface Overview {
  /** All-time and unscoped: what the instance holds. */
  summary: { events: number; issues: number }
  range: OverviewRange
  stepMs: number
  series: OverviewBucket[]
  /** Newest first. */
  deploys: OverviewDeploy[]
  totals: OverviewTotals
}

export type RepositoryIssue = {
  id: string
  title: string
  culprit: string
  eventCount: number
  userCount: number
  lastSeen: Date
  regressedAt: Date | null
}
