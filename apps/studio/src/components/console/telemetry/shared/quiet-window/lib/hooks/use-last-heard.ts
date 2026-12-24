import { useQuery } from '@tanstack/react-query'
import { useConsoleScope } from '@/components/console/shared/console-scope'
import { type WhiskersLatestTelemetry, whiskersLatestTelemetryQuery } from '@/integrations/whiskers'
import type { QuietSignal } from '../types'
import { lastHeardOf } from '../utils'

/** When the scope last sent anything, over everything still kept: `null` when it never did. */
export function useLastHeard(signal: QuietSignal) {
  const { projectIds } = useConsoleScope()
  return useQuery({
    ...whiskersLatestTelemetryQuery(projectIds),
    retry: false,
    select: (answer: WhiskersLatestTelemetry) => lastHeardOf(signal, answer),
  })
}
