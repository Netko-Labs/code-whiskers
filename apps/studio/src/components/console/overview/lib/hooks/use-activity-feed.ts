import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { recentTriageActivityQuery } from '@/integrations/studio-api'
import {
  whiskersIssuesQuery,
  whiskersLogPatternsQuery,
  whiskersProjectsQuery,
  whiskersReviewsQuery,
} from '@/integrations/whiskers'
import { slugOf } from '@/shared/github-url'
import { isInScope, useConsoleScope } from '../../../shared/console-scope'
import { useRetryFailed } from '../../../shared/failed-reads'
import type { ActivityFeed } from '../types'
import { activityIssueIds, activitySubject, toFeedEntries } from '../utils'
import { FEED_LIMIT } from '../values'

/**
 * Studio's decisions and whiskers' regressions, plus finished reviews. What a decision was about is
 * named by whiskers: issues are read once by id, log patterns and projects are what the console has.
 */
export function useActivityFeed(): ActivityFeed {
  const scope = useConsoleScope()
  const activity = useQuery({ ...recentTriageActivityQuery(), retry: false })
  const reviews = useQuery({ ...whiskersReviewsQuery(), retry: false })
  const patterns = useQuery({ ...whiskersLogPatternsQuery(scope.projectIds), retry: false }).data
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false }).data
  const ids = activityIssueIds(activity.data ?? [])
  const issues = useInfiniteQuery({
    ...whiskersIssuesQuery({ status: 'all', sort: 'last_seen', ids, limit: ids.length || 1 }),
    enabled: ids.length > 0,
    retry: false,
  })

  const entries = useMemo(() => {
    const titled = (issues.data?.pages ?? []).flatMap((page) => page.issues)
    return toFeedEntries(
      {
        activity: (activity.data ?? []).filter((entry) => isInScope(scope, activitySubject(entry))),
        reviews: (reviews.data ?? []).filter((review) =>
          isInScope(scope, { repository: slugOf(review) }),
        ),
        titles: new Map(titled.map((issue) => [issue.id, issue.title])),
        patterns: patterns ?? [],
        projects: projects ?? [],
      },
      FEED_LIMIT,
    )
  }, [activity.data, reviews.data, issues.data, patterns, projects, scope])

  const missing = [
    { name: 'decisions', query: activity },
    { name: 'reviews', query: reviews },
  ].filter(({ query }) => query.isError && !query.data)
  const isUnnamed = ids.length > 0 && issues.isPending
  return {
    entries,
    isLoading: activity.isPending || reviews.isPending || isUnnamed,
    missing: missing.map(({ name }) => name),
    retry: useRetryFailed(),
  }
}
