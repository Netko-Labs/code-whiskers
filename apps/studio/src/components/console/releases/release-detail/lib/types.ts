import type { SearchSchemaInput } from '@tanstack/react-router'
import type {
  ReleaseIssueList,
  WhiskersDeployEntry,
  WhiskersIssue,
  WhiskersProject,
  WhiskersReleaseDetail,
} from '@/integrations/whiskers'

export type ReleaseSearch = {
  project: string
}

export type ReleaseSearchInput = {
  project?: string
} & SearchSchemaInput

export type ReleasePageProps = {
  version: string
  projectId: string
}

export type ReleaseDetailState = {
  detail: WhiskersReleaseDetail | undefined
  project: WhiskersProject | undefined
  isMissing: boolean
  isError: boolean
  retry: () => void
}

/** A list whose first page came with the release. */
export type PagedList<TRow> = {
  rows: TRow[]
  total: number
  hasMore: boolean
  isLoading: boolean
  isError: boolean
  showMore: () => void
}

export type CursorPage = { nextCursor: string | null }

export type SeededPages<TPage> = Omit<PagedList<never>, 'rows' | 'total'> & { pages: TPage[] }

export type ReleaseHeaderProps = {
  detail: WhiskersReleaseDetail
  projectName: string | null
}

export type ReleaseSectionProps = {
  detail: WhiskersReleaseDetail
}

export type ReleaseIssueListProps = {
  detail: WhiskersReleaseDetail
  list: ReleaseIssueList
}

export type ReleaseIssueRowProps = {
  issue: WhiskersIssue
}

export type ReleaseDeployRowProps = {
  deploy: WhiskersDeployEntry
}

export type IssueListCopy = {
  title: string
  none: string
}

export type IssueTotals = {
  total: number
  /** Not said for what it fixed: those are all closed. */
  open?: number
}
