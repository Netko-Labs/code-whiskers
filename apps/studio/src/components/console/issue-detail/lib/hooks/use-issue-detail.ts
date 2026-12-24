import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { type IssuePeriod, type WhiskersIssue, whiskersIssueQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../shared/failed-reads'
import { readIssue } from '../../../shared/issue-lifecycle'
import type { IssueDetailState } from '../types'
import { firstPeriodOf, readStatusOf } from '../utils'

/** Reads whiskers, painting the row a list already had until the whole issue arrives. */
export function useIssueDetail(issueId: string, seed?: WhiskersIssue): IssueDetailState {
  const queryClient = useQueryClient()
  const [picked, setPeriod] = useState<IssuePeriod | null>(null)
  const known = readIssue(queryClient, issueId) ?? seed
  const period = picked ?? firstPeriodOf(known, new Date())
  const query = useQuery({ ...whiskersIssueQuery(issueId, period), retry: false })

  return {
    issue: query.data?.issue ?? known,
    detail: query.data,
    status: readStatusOf(query),
    period,
    setPeriod,
    retry: useRetryFailed(),
  }
}
