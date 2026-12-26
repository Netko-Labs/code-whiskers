import type { InfiniteData } from '@tanstack/react-query'
import type { AlertRule } from '@/integrations/alerts-api'
import type { Member } from '@/integrations/studio-api'
import type {
  WhiskersIssue,
  WhiskersIssuePage,
  WhiskersLogPattern,
  WhiskersProject,
  WhiskersPullRequest,
} from '@/integrations/whiskers'
import type { ConsoleItem, ConsoleOrg, TriageBucket } from '../console-model'

export type Teammate = Pick<Member, 'id' | 'name' | 'image'>

/**
 * `stale` still shows its last answer, `missing` never had one, `refused` was told no: none of them
 * may pass for a zero.
 */
export type SourceStatus = 'ready' | 'stale' | 'pending' | 'missing' | 'refused'

export type SourceState = {
  status: SourceStatus
  /** Epoch milliseconds of the last answer, 0 for none. */
  answeredAt: number
  /** There is more than was read, and it may need someone: a count of it is a lower bound. */
  isCut?: boolean
}

/** The lists an inbox item can come from; each one answers or fails on its own. */
export type ItemSource = 'issues' | 'reviews' | 'logs' | 'alerts'

/**
 * What else a count leans on: the issues and the pull requests somebody owns or snoozed, what was
 * decided, which projects a repository has, who "me" is.
 */
export type CountSource = ItemSource | 'held' | 'heldReviews' | 'decisions' | 'projects' | 'viewer'

export type CountReach = {
  bucket?: TriageBucket
  /** The lists it adds up; every list of the bucket when left out. */
  lists?: ItemSource[]
  isScoped?: boolean
}

/** The lists a count can't see: these failed or refused, those are still on their way. */
export type Unanswered<Name extends string> = {
  missing: Name[]
  waiting: Name[]
}

/** What a React Query result has to say about its source. */
export type SourceQuery = {
  data: unknown
  error: unknown
  dataUpdatedAt: number
  /** How often it failed: while it is tried again there is no `error` to go by. */
  errorUpdateCount: number
  isCut?: boolean
}

export type IssuePages = InfiniteData<WhiskersIssuePage>

/** The issues that wait beyond the ones that were read. */
export type BeyondIssues = {
  /** Null when the worker cannot say how many. */
  count: number | null
  /** Some of them may have come back: the regressions that were read are not all there are. */
  hasRegressions: boolean
  hasMore: boolean
  isLoading: boolean
  isError: boolean
  read: () => void
}

export type WaitingIssues = {
  rows: WhiskersIssue[]
  source: SourceQuery
  beyond: BeyondIssues
}

/** What the items of the console are made from. */
export type ItemRows = {
  waiting: WhiskersIssue[]
  held: WhiskersIssue[]
  pulls: WhiskersPullRequest[]
  patterns: WhiskersLogPattern[]
  rules: AlertRule[]
  projects: WhiskersProject[]
}

export type ConsoleItemsResult = {
  items: ConsoleItem[]
  /** The minute it is, for whoever says what is snoozed, new or how old. */
  now: Date
  /** Counting `items` is only a total once everything `countSources` names has answered. */
  sources: Record<CountSource, SourceState>
  beyond: BeyondIssues
}

export type DoneItemsResult = {
  /** Every item that was decided about, also one that moved again and waits once more. */
  items: ConsoleItem[]
  /** Decisions about something that is closed, deleted or silent by now. */
  goneCount: number
  sources: Partial<Record<CountSource, SourceState>>
}

export type OrganizationsResult = {
  orgs: ConsoleOrg[]
  /** `none` is an answer: the App is not installed anywhere the viewer can see. */
  status: 'loading' | 'failed' | 'none' | 'ready'
}
