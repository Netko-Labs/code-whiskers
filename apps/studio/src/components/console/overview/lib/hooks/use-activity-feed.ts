import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { recentTriageActivityQuery } from '@/integrations/studio-api'
import { whiskersIssuesQuery, whiskersReviewsQuery } from '@/integrations/whiskers'
import { isInScope, type ScopedSubject, useConsoleScope } from '../../../shared/console-scope'
import { useRetryFailed } from '../../../shared/failed-reads'
import { useConsoleStore } from '../../../use-console-store'
import type { ActivityFeed } from '../types'
import { activityIssueIds, activitySubject, toFeedEntries } from '../utils'
import { FEED_LIMIT } from '../values'

/**
 * Studio's decisions and whiskers' regressions, plus finished reviews. Issue titles live in
 * whiskers, so the issues the activity names are read once by id.
 */
export function useActivityFeed(): ActivityFeed {
  const scope = useConsoleScope()
  const orgLogin = useConsoleStore((s) => s.orgLogin)
  const activity = useQuery({ ...recentTriageActivityQuery(), retry: false })
  const reviews = useQuery({ ...whiskersReviewsQuery(), retry: false })
  const ids = activityIssueIds(activity.data ?? [])
  const issues = useInfiniteQuery({
    ...whiskersIssuesQuery({ status: 'all', sort: 'last_seen', ids, limit: ids.length || 1 }),
    enabled: ids.length > 0,
    retry: false,
  })

  const entries = useMemo(() => {
    const organization = orgLogin && `${orgLogin.toLowerCase()}/`
    const isMine = (subject: ScopedSubject) =>
      isInScope(scope, subject) &&
      (!organization ||
        !subject.repository ||
        subject.repository.toLowerCase().startsWith(organization))
    const titled = (issues.data?.pages ?? []).flatMap((page) => page.issues)
    return toFeedEntries(
      {
        activity: (activity.data ?? []).filter((entry) => isMine(activitySubject(entry))),
        reviews: (reviews.data ?? []).filter(({ owner, repo }) =>
          isMine({ repository: `${owner}/${repo}` }),
        ),
        titles: new Map(titled.map((issue) => [issue.id, issue.title])),
      },
      FEED_LIMIT,
    )
  }, [activity.data, reviews.data, issues.data, scope, orgLogin])

  const missing = [
    { name: 'decisions', query: activity },
    { name: 'reviews', query: reviews },
  ].filter(({ query }) => query.isError && !query.data)
  return {
    entries,
    isLoading: activity.isPending || reviews.isPending,
    missing: missing.map(({ name }) => name),
    retry: useRetryFailed(),
  }
}
