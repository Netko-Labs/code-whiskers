import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { alertFiringsQuery } from '@/integrations/alerts-api'
import { organizationsQuery } from '@/integrations/studio-api'
import type { WhiskersOverview } from '@/integrations/whiskers'
import type { ConsoleItem } from '../../../shared/console-model'
import { useConsoleScope } from '../../../shared/console-scope'
import type { Timeline } from '../types'
import { isFiringInScope, timelineOf } from '../utils'

/** Studio's firings on the worker's clock. */
export function useTimeline(
  overview: WhiskersOverview | undefined,
  attention: ConsoleItem[],
): Timeline {
  const scope = useConsoleScope()
  const { data: firings } = useQuery({ ...alertFiringsQuery(), retry: false })
  const { data: organizations } = useQuery({ ...organizationsQuery(), retry: false })

  return useMemo(
    () =>
      timelineOf({
        overview,
        firings: firings ?? null,
        attention,
        isMine: (firing) => isFiringInScope(firing, scope, organizations ?? []),
      }),
    [overview, firings, scope, organizations, attention],
  )
}
