import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { alertFiringsQuery } from '@/integrations/alerts-api'
import { type WhiskersOverview, whiskersProjectsQuery } from '@/integrations/whiskers'
import type { ConsoleItem } from '../../../shared/console-model'
import { firingsIn, useConsoleScope, useForeignOwner } from '../../../shared/console-scope'
import type { Timeline } from '../types'
import { canCountScope, timelineOf } from '../utils'

/** Studio's firings on the worker's clock, the same that Alerts lists for this scope. */
export function useTimeline(
  overview: WhiskersOverview | undefined,
  attention: ConsoleItem[],
): Timeline {
  const scope = useConsoleScope()
  const isUnread = useForeignOwner(scope) !== null
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const { data: firings } = useQuery({
    ...alertFiringsQuery(firingsIn(scope)),
    enabled: canCountScope(scope, projects),
    retry: false,
  })

  return useMemo(
    () => timelineOf({ overview, firings: isUnread ? null : (firings ?? null), attention }),
    [overview, firings, isUnread, attention],
  )
}
