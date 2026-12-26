import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'
import { triageKey, triageQuery } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import {
  issueTriageRef,
  teammateOf,
  useMembers,
  useTriageRecords,
} from '../../../shared/console-data'
import { useRetryFailed } from '../../../shared/failed-reads'
import type { AssigneesState } from '../types'

/** Who has each issue. */
export function useAssignees(): AssigneesState {
  const { isLoadingError } = useQuery({ ...triageQuery(), retry: false })
  const records = useTriageRecords()
  const members = useMembers()
  const assigneeOf = useCallback(
    (issue: WhiskersIssue) =>
      teammateOf(members, records.get(triageKey(issueTriageRef(issue)))?.assigneeUserId),
    [records, members],
  )
  return { assigneeOf, isFailed: isLoadingError, retry: useRetryFailed() }
}
