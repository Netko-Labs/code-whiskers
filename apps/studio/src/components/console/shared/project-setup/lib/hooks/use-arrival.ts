import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { whiskersLatestIssueQuery, whiskersProjectQuery } from '@/integrations/whiskers'
import { ARRIVAL_FALLBACK_MS } from '../constants'
import type { Arrival, Signal } from '../types'
import { appErrorOf, arrivalOf, eventSignalOf, telemetrySignalOf } from '../utils'

/**
 * Watches what a project sends, errors or logs and traces. The realtime topics refresh both reads
 * when something lands, so the interval is only for a socket that is down.
 */
export function useArrival(projectId: string, isTelemetry: boolean): Arrival {
  const [first, setFirst] = useState<Signal | null>()
  const listening = { retry: false, refetchInterval: ARRIVAL_FALLBACK_MS }
  const issue = useQuery({
    ...whiskersLatestIssueQuery(projectId),
    ...listening,
    enabled: !isTelemetry,
    select: eventSignalOf,
  })
  const heard = useQuery({
    ...whiskersProjectQuery(projectId),
    ...listening,
    select: isTelemetry ? telemetrySignalOf : appErrorOf,
  })
  const landed = isTelemetry ? heard : issue
  if (first === undefined && landed.data !== undefined) setFirst(landed.data)
  return arrivalOf({ latest: landed.data, first, heard: heard.data, isFailing: landed.isError })
}
