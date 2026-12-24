import { useQuery } from '@tanstack/react-query'
import { triageActivityQuery } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import { issueTriageRef } from '../../../shared/console-data'
import { useRetryFailed } from '../../../shared/failed-reads'
import type { IssueActivityState } from '../types'
import { newestFirst, readStatusOf } from '../utils'

/** Every decision and comment, newest first. */
export function useIssueActivity(issue: WhiskersIssue): IssueActivityState {
  const query = useQuery({ ...triageActivityQuery(issueTriageRef(issue)), retry: false })
  const status = readStatusOf(query)

  return {
    entries: newestFirst(query.data ?? []),
    status: status === 'missing' ? 'failed' : status,
    retry: useRetryFailed(),
  }
}
