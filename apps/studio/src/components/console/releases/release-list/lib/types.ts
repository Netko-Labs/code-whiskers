import type { SearchSchemaInput } from '@tanstack/react-router'
import type { WhiskersProject, WhiskersRelease } from '@/integrations/whiskers'
import type { ConsoleScope } from '../../../shared/console-scope'

export type ReleaseListSearch = {
  /** `open`: only releases that left something unresolved. */
  show?: 'open'
  /** Several are separated by commas. */
  environment?: string
  project?: string
  q?: string
  /** Always dropped: kept in the address, an older tab would choose `show` again on every click. */
  tab?: undefined
}

export type ReleaseListSearchInput = {
  show?: string
  environment?: string
  project?: string
  q?: string
  /** From before the page had a route of its own: 1 was "With new issues". */
  tab?: number
} & SearchSchemaInput

export type ReleaseListProps = {
  search: ReleaseListSearch
}

export type ReleaseListUpdate = (patch: Partial<ReleaseListSearch>) => void

export type ReadOutcome = { data: unknown; isError: boolean }

export type ReleaseListState = {
  releases: WhiskersRelease[]
  total: number
  environments: string[]
  /** An environment is picked: it narrows which releases are listed, not their numbers. */
  isOfEnvironment: boolean
  scope: ConsoleScope
  /** What the reader could set a release on, in scope. */
  projects: WhiskersProject[]
  projectName: (projectId: string) => string
  isLoading: boolean
  isError: boolean
  /** The rows on screen answer the previous filter. */
  isStale: boolean
  retry: () => void
  hasMore: boolean
  isLoadingMore: boolean
  isMoreError: boolean
  showMore: () => void
}

export type ReleaseOutcome = {
  text: string
  isOpen: boolean
}

export type ReleaseListRowProps = {
  release: WhiskersRelease
  /** Absent when every row would say the same. */
  projectName?: string
  /** The busiest day of any release on screen. */
  scale: number
}

export type ReleaseListRowsProps = {
  list: ReleaseListState
}

export type ReleaseListToolbarProps = {
  search: ReleaseListSearch
  update: ReleaseListUpdate
  environments: string[]
  projectName: (projectId: string) => string
}

export type ReleaseListNoMatchProps = Pick<ReleaseListToolbarProps, 'search' | 'update'>

export type ReleaseListEmptyProps = {
  scope: ConsoleScope
  projects: WhiskersProject[]
}
