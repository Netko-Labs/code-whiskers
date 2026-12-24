import { useQuery } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { triageQuery } from '@/integrations/studio-api'
import type { WhiskersIssue } from '@/integrations/whiskers'
import {
  issueTriageRef,
  triageKey,
  useMembers,
  useTriageRecords,
} from '../../../shared/console-data'
import { useRetryFailed } from '../../../shared/failed-reads'
import type { AssigneesState } from '../types'

/** Who has each issue; someone whose name has not loaded still counts as having it. */
export function useAssignees(): AssigneesState {
  const { isLoadingError } = useQuery({ ...triageQuery(), retry: false })
  const records = useTriageRecords()
  const members = useMembers()
  const byId = useMemo(() => new Map(members.map((member) => [member.id, member])), [members])
  const assigneeOf = useCallback(
    (issue: WhiskersIssue) => {
      const id = records.get(triageKey(issueTriageRef(issue)))?.assigneeUserId
      return id ? (byId.get(id) ?? { id, name: 'A teammate', image: null }) : null
    },
    [records, byId],
  )
  return { assigneeOf, isFailed: isLoadingError, retry: useRetryFailed() }
}
