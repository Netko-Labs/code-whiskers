import type {
  PullRequestBand,
  PullRequestState,
  WhiskersPullRequest,
  WhiskersPullRequestList,
} from '@/integrations/whiskers'
import type { ConsoleScope } from '../../../shared/console-scope'

export type PullRequestSearch = {
  /** The tab, when it is not Open. */
  state?: Exclude<PullRequestState, 'open'>
  q?: string
  mine?: '1'
}

export type PullRequestSearchUpdate = (patch: Partial<PullRequestSearch>) => void

/**
 * Why there are no rows: nothing was ever reviewed, the scope has nothing, a filter hides it all, or
 * this tab is empty while another is not.
 */
export type PullRequestListView =
  | 'loading'
  | 'failed'
  | 'rows'
  | 'no-repository'
  | 'unused'
  | 'empty-scope'
  | 'no-matches'
  | 'empty-tab'

export type PullRequestListFacts = {
  rowCount: number
  counts: WhiskersPullRequestList['counts'] | undefined
  isPending: boolean
  isFailed: boolean
  hasRepository: boolean
  isScoped: boolean
  isFiltered: boolean
}

export type PullRequestGroup = {
  key: PullRequestBand
  label: string
  /** The worker's count: more of them may still have to be loaded. */
  count: number
  rows: WhiskersPullRequest[]
}

export type ArrivalEntry = {
  key: string
  /** Changes with every push, verdict and merge. */
  stamp: string
  at: number
}

export type ArrivalMemory = {
  /** What the entries answer: another tab, filter or page starts over. */
  question: string
  entries: ArrivalEntry[]
}

export type GithubLogin = {
  /** `null` until it is known, and for an account that never signed in with GitHub. */
  login: string | null
  isPending: boolean
  isError: boolean
}

export type PullRequestListState = {
  view: PullRequestListView
  state: PullRequestState
  rows: WhiskersPullRequest[]
  /** One group without a header when the worker does not say what each waits for. */
  groups: PullRequestGroup[] | null
  counts: WhiskersPullRequestList['counts'] | undefined
  total: number
  scope: ConsoleScope
  /** Stamps of the rows that changed while the page was open. */
  arrivals: ReadonlyMap<string, string>
  /** `null` when nobody is signed in with GitHub, so nothing is "mine". */
  viewerLogin: string | null
  /** Repositories with reviews switched off, in lower case. */
  pausedSlugs: ReadonlySet<string>
  isStale: boolean
  isRefreshFailed: boolean
  hasMore: boolean
  isLoadingMore: boolean
  isLoadMoreFailed: boolean
  loadMore: () => void
  retry: () => void
}

export type PullRequestsPageProps = {
  search: PullRequestSearch
}

export type PullRequestsPartProps = PullRequestsPageProps & {
  update: PullRequestSearchUpdate
  list: PullRequestListState
}

export type PullRequestsFooterProps = {
  list: PullRequestListState
}

export type PullRequestRowProps = {
  pull: WhiskersPullRequest
  /** Left out where the scope has said it. */
  repository: string | null
  isPaused: boolean
  arrival: string | undefined
}

export type PullRequestPlaceProps = Pick<PullRequestRowProps, 'pull' | 'repository' | 'isPaused'>

export type PullRequestRoundsProps = {
  pull: WhiskersPullRequest
}
