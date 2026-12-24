import {
  type ReleaseIssueList,
  type WhiskersIssue,
  type WhiskersReleaseDetail,
  whiskersReleaseIssuePages,
} from '@/integrations/whiskers'
import type { PagedList } from '../types'
import { firstIssuesOf, issueTotalsOf, uniqueById } from '../utils'
import { useSeededPages } from './use-seeded-pages'

export function useReleaseIssues(
  detail: WhiskersReleaseDetail,
  list: ReleaseIssueList,
): PagedList<WhiskersIssue> {
  const { projectId, version } = detail.release
  const { total } = issueTotalsOf(detail, list)
  const { pages, ...rest } = useSeededPages(
    whiskersReleaseIssuePages({ projectId, version }, list),
    { issues: firstIssuesOf(detail, list), nextCursor: detail.cursors[list], total },
  )
  return { ...rest, total, rows: uniqueById(pages.flatMap((page) => page.issues)) }
}
