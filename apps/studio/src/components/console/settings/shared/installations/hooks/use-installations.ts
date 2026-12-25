import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { installationsQuery } from '@/integrations/studio-api'
import { useMinute } from '@/shared/format-date'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { InstallationDirectory } from '../types'
import { groupInstallations } from '../utils'

/** Which GitHub accounts are let in, which wait for a member, and which were turned away. */
export function useInstallations(): InstallationDirectory {
  const query = useQuery({ ...installationsQuery(), retry: false })
  const retry = useRetryFailed()
  const groups = useMemo(() => groupInstallations(query.data ?? []), [query.data])
  useMinute()

  return {
    ...groups,
    isLoading: query.isPending,
    isError: query.isLoadingError,
    retry,
  }
}
