import type {
  RELEASE_ISSUE_LISTS,
  Release,
  ReleaseCommit,
  ReleaseListQuery,
} from '@code-whiskers/whiskers-domain'
import type { CommitStatus } from '../../releases'
import type { Cursor, HistogramBucket, IssuePage, IssueRow } from '../tracker/types'

export type ReleaseIssueListName = (typeof RELEASE_ISSUE_LISTS)[number]

export type Row = Record<string, unknown>

export interface ReleaseKey {
  projectId: string
  version: string
}

/** What an environment runs now. */
export interface CurrentRelease {
  projectId: string
  environment: string
  releaseId: string
  /** Null when only events say so. */
  deployId: string | null
}

export interface ReleaseEventStats {
  events: number
  issues: number
  users: number
  environments: string[]
  /** The environment most of its events came from. */
  environment: string | null
}

export interface IssueTotals {
  total: number
  /** Still unresolved. */
  open: number
}

export interface NewIssueCount extends IssueTotals {
  errors: number
  openErrors: number
}

export type ReleaseIssuePage = IssuePage & {
  open: number
  openErrors: number
}

export interface ReleaseFilter {
  query: Omit<ReleaseListQuery, 'projectId' | 'limit'> & { limit: number }
  projectIds?: string[]
}

/** A release row with what a commit link needs from its project. */
export interface ReleaseWithProject {
  release: Release
  projectRepository: string | null
}

export interface ReleaseCurrents {
  /** Keyed by `pairKey(project, environment)`. */
  byEnvironment: Map<string, CurrentRelease>
  /** Every environment the scope's releases reached, sorted. */
  names: string[]
}

export interface PageOf {
  cursor?: Cursor
  limit: number
}

export interface DeploySummary {
  id: string
  releaseId: string
  environment: string
  deployedAt: Date
  url: string | null
  name: string | null
}

export interface DeployPage {
  deploys: DeployEntry[]
  nextCursor: string | null
  total: number
}

export interface ReleaseEnvironment {
  name: string
  isCurrent: boolean
  deployedAt: Date | null
}

export interface ReleaseSummary {
  id: string
  projectId: string
  /** The version; named `release` like the events that carry it. */
  release: string
  environment: string | null
  environments: ReleaseEnvironment[]
  firstSeen: Date
  lastSeen: Date
  events: number
  issues: number
  newIssues: number
  newErrors: number
  openNewIssues: number
  /** New errors nobody has resolved: what makes a release red. */
  openNewErrors: number
  /** Issues that came back in it from resolved. */
  regressedIssues: number
  openRegressedIssues: number
  /** Daily events, oldest first, today last. */
  trend: number[]
  commitCount: number
  lastDeploy: DeploySummary | null
  repository: string | null
  commitSha: string | null
}

export interface ReleasePage {
  releases: ReleaseSummary[]
  nextCursor: string | null
  total: number
  /** Every environment releases in the scope reached, whatever the filters say. */
  environments: string[]
}

export interface ReviewVerdict {
  id: string
  status: string
  verdict: string | null
}

export type CommitView = Omit<ReleaseCommit, 'releaseId'> & {
  review: ReviewVerdict | null
  /** New issues of this release whose stack runs through a file the commit changed. */
  suspectIssueIds: string[]
}

export type SuspectCommit = Omit<ReleaseCommit, 'releaseId'> & {
  review: ReviewVerdict | null
  matchedFiles: string[]
}

export type DeployEntry = DeploySummary & {
  version: string
  /** The newest deploy of its environment: what runs there now. */
  isActive: boolean
  /** Always true since the list is the release's own; an older console still reads it. */
  isThisRelease: boolean
}

export interface ReleaseStats {
  events: number
  issues: number
  users: number
  newIssues: number
  openNewIssues: number
  openNewErrors: number
  regressedIssues: number
  openRegressedIssues: number
  resolvedIssues: number
  deploys: number
}

export interface ReleaseDetail {
  release: Release
  /** Where the commits live: the release's repository, else the project's. */
  repository: string | null
  commitSha: string | null
  previousVersion: string | null
  commitStatus: CommitStatus
  stats: ReleaseStats
  environments: (ReleaseEnvironment & { count: number })[]
  histogram: HistogramBucket[]
  /** First pages: `stats` says how many there are, `cursors` reach the rest. */
  newIssues: IssueRow[]
  regressedIssues: IssueRow[]
  resolvedIssues: IssueRow[]
  deploys: DeployEntry[]
  cursors: Record<ReleaseIssueListName | 'deploys', string | null>
  commits: CommitView[]
  /** The range holds more commits than are kept; `compareUrl` has them all. */
  isCommitsTruncated: boolean
  compareUrl: string | null
}

export interface SuspectCommits {
  version: string | null
  /** Where the commits live: the release's repository, else the project's. */
  repository: string | null
  commitStatus: CommitStatus | null
  commits: SuspectCommit[]
}

export interface Neighbours {
  previous: Pick<Release, 'version' | 'firstSeen'> | null
  next: Pick<Release, 'version' | 'firstSeen'> | null
}
