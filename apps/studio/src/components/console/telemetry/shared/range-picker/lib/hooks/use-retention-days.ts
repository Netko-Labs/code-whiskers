import { useQuery } from '@tanstack/react-query'
import { whiskersInstanceQuery } from '@/integrations/whiskers'
import { DEFAULT_RETENTION_DAYS, RETENTION_STALE_MS } from '../values'

/** How many days of logs and traces the worker keeps; its default until it answers. */
export function useRetentionDays(): number {
  const { data } = useQuery({
    ...whiskersInstanceQuery(),
    retry: false,
    staleTime: RETENTION_STALE_MS,
    select: (instance) => instance.telemetryRetentionDays,
  })
  return data ?? DEFAULT_RETENTION_DAYS
}
