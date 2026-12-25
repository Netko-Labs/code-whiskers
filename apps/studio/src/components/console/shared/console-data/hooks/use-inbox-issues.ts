import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { type IssueListParams, whiskersIssuesQuery } from '@/integrations/whiskers'
import type { InboxIssues } from '../types'
import { goesOnWithin, isFlooded, issuesOf, joinedSource } from '../utils'
import {
  INBOX_ISSUE_QUERY,
  ISSUE_BADGE_MS,
  NEWEST_ISSUE_QUERY,
  REGRESSED_ISSUE_QUERY,
  RETURNED_ISSUE_QUERY,
} from '../values'

const useIssueList = (params: IssueListParams, enabled = true) =>
  useInfiniteQuery({ ...whiskersIssuesQuery(params), retry: false, enabled })

/**
 * Unresolved issues, the one seen last first. When a page can't hold them, what came back, what is
 * new and what the viewer owns are asked for by themselves, so a hundred busier ones hide nothing.
 */
export function useInboxIssues(ownedIds: string[]): InboxIssues {
  const page = useIssueList(INBOX_ISSUE_QUERY)
  const isBusy = goesOnWithin(page.data, 'lastSeen', ISSUE_BADGE_MS)
  const ownsMore = page.hasNextPage && ownedIds.length > 0
  const regressed = useIssueList(REGRESSED_ISSUE_QUERY, isBusy)
  const returned = useIssueList(RETURNED_ISSUE_QUERY, isBusy)
  const newest = useIssueList(NEWEST_ISSUE_QUERY, isBusy)
  const owned = useIssueList({ ...INBOX_ISSUE_QUERY, ids: ownedIds }, ownsMore)

  const lists = {
    page: page.data,
    regressed: isBusy ? regressed.data : undefined,
    returned: isBusy ? returned.data : undefined,
    newest: isBusy ? newest.data : undefined,
    owned: ownsMore ? owned.data : undefined,
  }
  const rows = useMemo(
    () => issuesOf(lists.page, lists.regressed, lists.returned, lists.newest, lists.owned),
    [lists.page, lists.regressed, lists.returned, lists.newest, lists.owned],
  )
  const source = joinedSource([
    page,
    ...(isBusy ? [regressed, returned, newest] : []),
    ...(ownsMore ? [owned] : []),
  ])

  return {
    rows,
    total: page.data?.pages[0]?.total ?? 0,
    source: { ...source, isCut: isFlooded(lists) },
  }
}
