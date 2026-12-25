import type {
  Event,
  ISSUE_BADGES,
  Issue,
  IssueListQuery,
  IssueTransition,
  OverviewRange,
  Project,
  ProjectKey,
} from '@code-whiskers/whiskers-domain'
import type { RefusedToday } from '../usage'

export interface EventFrame {
  file: string
  function: string
  line: number | null
  column: number | null
  isInApp: boolean
  context: string | null
  /** Source lines around `context`, when the SDK read them. */
  preContext: string[]
  postContext: string[]
  /** Local variables of our own frames; Python sends them by default. */
  variables: Record<string, unknown> | null
}

export interface EventException {
  type: string | null
  value: string | null
  /** How the SDK caught it: `onunhandledrejection`, `express`… */
  mechanism: string | null
  /** Where the error above holds this one: `cause`, or `errors[0]` when it holds several. */
  source: string | null
  /** False when nothing caught it but the SDK. */
  isHandled: boolean | null
  /** Throwing frame first. */
  frames: EventFrame[]
  /** As sent; more than `frames` when the stack was cut. */
  totalFrames: number
}

export interface EventRequest {
  method: string | null
  url: string | null
  query: string | null
  headers: Record<string, unknown> | null
  cookies: Record<string, unknown> | null
  data: unknown
}

export interface EventCrumb {
  /** ISO, whatever the SDK sent. */
  timestamp: string | null
  type: string | null
  category: string
  level: string
  message: string
}

interface EventLogLine {
  timestamp: Date
  level: string
  service: string
  message: string
}

export interface EventDetail {
  /** When it happened by the sender's clock, the one its breadcrumbs use. */
  occurredAt: string | null
  level: string
  message: string
  environment: string | null
  release: string | null
  traceId: string | null
  transaction: string | null
  /** What a message without a stack has to say where it came from. */
  logger: string | null
  /** The build of a release, as a phone's app has several. */
  dist: string | null
  serverName: string | null
  platform: string | null
  sdk: string | null
  /** The thrown error, then its causes. */
  exceptions: EventException[]
  /** The thrown error's own frames; what consoles from before `exceptions` read. */
  frames: EventFrame[]
  breadcrumbs: EventCrumb[]
  totalBreadcrumbs: number
  tags: Record<string, string>
  user: Record<string, unknown> | null
  request: EventRequest | null
  contexts: Record<string, Record<string, unknown>>
  extra: Record<string, unknown> | null
}

/** What the trace of an event left on this instance. */
export interface EventTrace {
  /** The lines closest to the event, oldest first. */
  logs: EventLogLine[]
  totalLogs: number
  /** Spans arrived too, so the trace page has something to show. */
  hasSpans: boolean
}

export interface IssueEventDetail extends EventDetail, EventTrace {
  receivedAt: Date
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

interface IssueEventSummary {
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
  /** Events still stored; the issue's own count includes those that expired. */
  total: number
}

interface ProjectEnvironments {
  projectId: string
  environments: string[]
  /** Without `test`, where only the console's own test event names it. */
  appEnvironments: string[]
  /** Some of its events name none. */
  hasUnnamed: boolean
}

export interface EventEnvironments {
  /** Of all the projects together, each once. */
  environments: string[]
  /** Without a project that names more than are looked up: its list would be cut short. */
  projects: ProjectEnvironments[]
}

export interface IssueFilter {
  query: IssueListQuery
  projectIds?: string[]
  ids?: string[]
}

export type ProjectSummary = Pick<
  Project,
  'id' | 'name' | 'repository' | 'createdAt' | 'lastEventAt' | 'lastLogAt' | 'lastSpanAt'
> & {
  keys: ProjectKey[]
  issues: number
  /** Still unresolved. */
  openIssues: number
  /** Null while nothing was turned away today. */
  refusedToday: RefusedToday | null
}

export interface BucketWindow {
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
  /** The organization whose reviews count when no repository is named. */
  owner?: string
}

interface OverviewBucket {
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

type OverviewTotals = Record<OverviewCount, number> & { unresolved: number }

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

/** `at` is when the event arrived that it came back on. */
export type Reopening = { issueId: string; kind: IssueTransition; at: Date }

export type ReopeningCause = Omit<Event, 'eventId' | 'payload' | 'userKey'>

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
