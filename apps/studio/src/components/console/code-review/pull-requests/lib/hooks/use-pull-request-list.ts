import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { githubLoginQuery } from '@/integrations/studio-api'
import { REVIEW_LIST_LIMIT, whiskersReviewsQuery } from '@/integrations/whiskers'
import { isInScope, useConsoleScope } from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { blockerCount, summarizePullRequests } from '../../../shared/review-model'
import type { PullRequestListState, PullRequestSearch } from '../types'
import {
  filterPullRequests,
  listOf,
  repoOptions,
  sortPullRequests,
  stateOptions,
  statesOf,
  verdictOptions,
  verdictsOf,
} from '../utils'
import { useArrivals } from './use-arrivals'

/** Reviews arrive per push; the list is per pull request, filtered in the browser. */
export function usePullRequestList(search: PullRequestSearch, query: string): PullRequestListState {
  const scope = useConsoleScope()
  const retry = useRetryFailed()
  const { data, isLoading, isError } = useQuery({
    ...whiskersReviewsQuery(),
    retry: false,
  })
  const viewerLogin = useQuery({ ...githubLoginQuery(), retry: false }).data?.login ?? null

  const all = useMemo(
    () =>
      summarizePullRequests(data ?? []).filter((row) => isInScope(scope, { repository: row.slug })),
    [data, scope],
  )
  const stamps = useMemo(
    () => all.map((row) => ({ key: row.key, stamp: `${row.latest.id}:${row.latest.status}` })),
    [all],
  )
  const arrivals = useArrivals(stamps)
  const isTruncated = (data?.length ?? 0) >= REVIEW_LIST_LIMIT

  return useMemo(() => {
    const filtered = filterPullRequests(all, {
      repos: listOf(search.repo),
      states: statesOf(search.state),
      verdicts: verdictsOf(search.verdict),
      author: search.mine ? viewerLogin : null,
      query,
    })
    return {
      rows: sortPullRequests(
        search.mine && !viewerLogin ? [] : filtered,
        search.sort ?? 'activity',
      ),
      total: all.length,
      reviewed: all.filter((row) => row.settled).length,
      running: all.filter((row) => row.verdict === 'running').length,
      blocked: all.filter((row) => blockerCount(row) > 0).length,
      isTruncated,
      repoOptions: repoOptions(all),
      stateOptions: stateOptions(all),
      verdictOptions: verdictOptions(all),
      viewerLogin,
      arrivals,
      isLoading,
      isError,
      retry,
    }
  }, [all, isTruncated, search, query, viewerLogin, arrivals, isLoading, isError, retry])
}
