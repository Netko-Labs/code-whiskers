import type {
  HotspotPlace,
  WhiskersHotspot,
  WhiskersHotspotPullRequest,
  WhiskersSeverityCounts,
} from '@/integrations/whiskers'
import type { ConsoleScope, ScopeReach } from '../../../shared/console-scope'
import type { FindingSeverity } from '../../shared/review-model'

export type CodebaseMapSearch = {
  blocking?: '1'
  q?: string
}

export type MapFilter = {
  /** Only directories with a critical or high finding. */
  isBlockingOnly: boolean
  query: string
}

export type MapFilterState = MapFilter & {
  isFiltered: boolean
  setQuery: (query: string) => void
  toggleBlocking: () => void
  clear: () => void
}

export type CodebaseMapView =
  | 'loading'
  | 'failed'
  | 'no-repository'
  | 'empty-scope'
  | 'unused'
  | 'no-matches'
  | 'rows'

export type CodebaseMapFacts = {
  shown: number
  /** Directories in the scope, before the filter. Missing until they are read. */
  total: number | undefined
  isFailed: boolean
  reach: ScopeReach
  isScoped: boolean
}

export type CodebaseMapState = {
  view: CodebaseMapView
  rows: WhiskersHotspot[]
  /** Findings of the busiest directory in the scope: every row is drawn on it. */
  scale: number
  total: number | undefined
  /** GitHub named the owners of every repository here, or said that there are none. */
  areOwnersKnown: boolean
  scope: ConsoleScope
  isRefreshFailed: boolean
  retry: () => void
}

/** The ticks of one severity as one path, in units of a finding by pixels of height. */
export type SeverityTicks = {
  severity: FindingSeverity
  path: string
}

export type CodebaseMapPageProps = {
  search: CodebaseMapSearch
}

export type CodebaseMapToolbarProps = {
  filter: MapFilterState
}

export type CodebaseMapBodyProps = {
  map: CodebaseMapState
  filter: MapFilterState
}

export type DirectoryListProps = Pick<CodebaseMapState, 'rows' | 'scale' | 'scope'>

export type DirectoryRowProps = {
  spot: WhiskersHotspot
  /** Nothing where the scope has said it. */
  repository: string | null
  scale: number
}

export type FindingTicksProps = {
  counts: WhiskersSeverityCounts
  scale: number
}

export type DirectoryFindingsProps = {
  place: HotspotPlace
}

export type PullRequestFindingsProps = {
  directory: string
  pull: WhiskersHotspotPullRequest
}
