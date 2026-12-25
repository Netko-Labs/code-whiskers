import { useQueryClient } from '@tanstack/react-query'
import { ALERTS_KEY } from '@/integrations/alerts-api'
import { integrationsQuery, STUDIO_QUERY_KEY } from '@/integrations/studio-api'

/** The destinations, and the rules and deliveries that name them. */
export function useRefreshDestinations(): () => Promise<unknown> {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: integrationsQuery().queryKey }),
      queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY, ALERTS_KEY] }),
    ])
}
