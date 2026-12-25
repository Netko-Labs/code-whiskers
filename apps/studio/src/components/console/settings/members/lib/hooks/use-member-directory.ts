import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { membersQuery } from '@/integrations/studio-api'
import { useViewer } from '../../../../shared/console-data'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { MemberDirectory } from '../types'
import { sortMembers } from '../utils'

export function useMemberDirectory(): MemberDirectory {
  const query = useQuery({ ...membersQuery(), retry: false })
  const retry = useRetryFailed()
  const viewerId = useViewer()?.id
  const members = useMemo(() => sortMembers(query.data ?? [], viewerId), [query.data, viewerId])

  return {
    members,
    viewerId,
    isLoading: query.isPending,
    isError: query.isLoadingError,
    retry,
  }
}
