import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { triageQuery, viewerQuery } from '@/integrations/studio-api'
import type { IssueStatusFilter } from '@/integrations/whiskers'
import type { AssignedIds } from '../types'
import { assignedIssueIds } from '../utils'

/** `ids` is undefined while "assigned to me" is off: the list then asks for everything. */
export function useAssignedIds(isOn: boolean, status: IssueStatusFilter): AssignedIds {
  const triage = useQuery({ ...triageQuery(), retry: false })
  const viewer = useQuery({ ...viewerQuery(), retry: false })
  const viewerId = viewer.data?.id
  const ids = useMemo(
    () => (isOn ? assignedIssueIds(triage.data ?? [], viewerId, status) : undefined),
    [isOn, triage.data, viewerId, status],
  )
  return {
    ids,
    isPending: isOn && (triage.isPending || viewer.isPending),
    isFailed: isOn && (triage.isLoadingError || viewer.isLoadingError),
    retry: () => {
      if (triage.isLoadingError) void triage.refetch()
      if (viewer.isLoadingError) void viewer.refetch()
    },
  }
}
