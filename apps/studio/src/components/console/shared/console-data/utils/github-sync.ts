import type { QueryClient } from '@tanstack/react-query'
import { STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import { WHISKERS_QUERY_KEY } from '@/integrations/whiskers'

/**
 * A sync may have just let this person in: until then the worker refused every read, so the ones
 * that failed start over along with studio's own.
 */
export async function refetchAfterSync(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY] }),
    queryClient.invalidateQueries({
      queryKey: [WHISKERS_QUERY_KEY],
      predicate: (query) => query.state.status === 'error',
    }),
  ])
}
