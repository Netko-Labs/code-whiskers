import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { apiKeysQuery } from '@/integrations/studio-api'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { ApiKeyListState } from '../types'
import { groupApiKeys } from '../utils'

export function useApiKeys(): ApiKeyListState {
  const query = useQuery({ ...apiKeysQuery(), retry: false })
  const retry = useRetryFailed()

  return useMemo(
    () => ({
      ...groupApiKeys(query.data ?? []),
      isLoading: query.isPending,
      isError: query.isLoadingError,
      retry,
    }),
    [query, retry],
  )
}
