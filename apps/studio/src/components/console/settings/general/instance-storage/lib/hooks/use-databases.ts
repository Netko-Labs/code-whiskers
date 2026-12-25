import { useQuery } from '@tanstack/react-query'
import { useRetryFailed } from '@/components/console/shared/failed-reads'
import { studioStorageQuery } from '@/integrations/studio-api'
import { whiskersInstanceQuery } from '@/integrations/whiskers'
import type { DatabaseState } from '../types'

/** Two databases that answer apart: one being silent says nothing about the other. */
export function useDatabases(): Record<'whiskers' | 'studio', DatabaseState> {
  const whiskers = useQuery({ ...whiskersInstanceQuery(), retry: false })
  const studio = useQuery({ ...studioStorageQuery(), retry: false })
  const retry = useRetryFailed()

  return {
    whiskers: {
      name: 'Whiskers',
      size: whiskers.data,
      isLoading: whiskers.isPending,
      isError: whiskers.isLoadingError,
      retry,
    },
    studio: {
      name: 'Studio',
      size: studio.data,
      isLoading: studio.isPending,
      isError: studio.isLoadingError,
      retry,
    },
  }
}
