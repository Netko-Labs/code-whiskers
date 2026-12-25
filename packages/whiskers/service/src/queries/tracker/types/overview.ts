import type { OverviewRange, Project, ProjectKey } from '@code-whiskers/whiskers-domain'
import type { RefusedToday } from '../../usage'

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
