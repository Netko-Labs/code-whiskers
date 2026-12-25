import type { InfiniteData } from '@tanstack/react-query'
import type { WhiskersIssue, WhiskersIssuePage } from '@/integrations/whiskers'
import type { ConsoleItem, ConsoleOrg } from '../console-model'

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

/** What else a count leans on: what was decided, which projects a repository has, who "me" is. */
export type CountSource = ItemSource | 'decisions' | 'projects' | 'viewer'

export type ConsoleItemsResult = {
  items: ConsoleItem[]
  /** Counting `items` is only a total once everything `countSources` names has answered. */
  sources: Record<CountSource, SourceState>
  /** Every unresolved issue; `items` holds the ones worth reading. */
  unresolvedTotal: number
}

export type OrganizationsResult = {
  orgs: ConsoleOrg[]
  isLoading: boolean
}

export type CountReach = {
  /** The lists it adds up; all of them when left out. */
  lists?: ItemSource[]
  isScoped?: boolean
  isMine?: boolean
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
  isCut?: boolean
}

export type IssuePages = InfiniteData<WhiskersIssuePage>

/** Each from the newest by its own date: seen last, seen last among those that came back, seen first. */
export type BusyIssueLists = Record<
  'page' | 'regressed' | 'returned' | 'newest',
  IssuePages | undefined
>

export type InboxIssues = {
  rows: WhiskersIssue[]
  /** Every unresolved issue, read or not. */
  total: number
  source: SourceQuery
}
