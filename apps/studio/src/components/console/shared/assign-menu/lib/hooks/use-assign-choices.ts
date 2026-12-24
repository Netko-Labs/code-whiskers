import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { membersQuery } from '@/integrations/studio-api'
import { useViewer } from '../../../console-data'
import { useRetryFailed } from '../../../failed-reads'
import type { AssignChoices } from '../types'
import { viewerFirst } from '../utils'

/** Who can have it, and whether that list can be trusted to be all of them. */
export function useAssignChoices(): AssignChoices {
  const members = useQuery({ ...membersQuery(), retry: false })
  const viewerId = useViewer()?.id
  const people = useMemo(() => viewerFirst(members.data ?? [], viewerId), [members.data, viewerId])
  const missing = members.isPending ? 'loading' : members.isLoadingError ? 'failed' : 'empty'

  return {
    people,
    viewerId,
    state: people.length > 0 ? 'ready' : missing,
    retry: useRetryFailed(),
  }
}
