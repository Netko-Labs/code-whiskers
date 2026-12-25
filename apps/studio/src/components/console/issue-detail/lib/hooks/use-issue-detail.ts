import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { type IssuePeriod, type WhiskersIssue, whiskersIssueQuery } from '@/integrations/whiskers'
import { useMinute } from '@/shared/format-date'
import { useIsGone, useRetryFailed } from '../../../shared/failed-reads'
import { readIssue } from '../../../shared/issue-lifecycle'
import type { IssueDetailState } from '../types'
import { firstPeriodOf, readStatusOf } from '../utils'

/**
 * Reads whiskers, painting the row a list already had until the whole issue arrives. One that was
 * deleted meanwhile is not shown any longer, whatever is still known of it.
 */
export function useIssueDetail(issueId: string, seed?: WhiskersIssue): IssueDetailState {
  const queryClient = useQueryClient()
  const [openedAt] = useState(() => new Date())
  const [picked, setPeriod] = useState<IssuePeriod | null>(null)
  const known = readIssue(queryClient, issueId) ?? seed
  const period = picked ?? firstPeriodOf(known, openedAt)
  const query = useQuery({ ...whiskersIssueQuery(issueId, period), retry: false })
  const isGone = useIsGone(query)
  useMinute()

  return {
    issue: isGone ? undefined : (query.data?.issue ?? known),
    detail: query.data,
    status: isGone ? 'missing' : readStatusOf(query),
    period,
    setPeriod,
    retry: useRetryFailed(),
  }
}
