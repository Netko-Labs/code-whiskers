import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { alertFiringsQuery } from '@/integrations/alerts-api'
import type { WhiskersOverview } from '@/integrations/whiskers'
import type { ConsoleItem } from '../../../shared/console-model'
import { useConsoleScope } from '../../../shared/console-scope'
import type { Timeline } from '../types'
import { timelineOf } from '../utils'

/** Studio's firings on the worker's clock; a firing with no project belongs to every scope. */
export function useTimeline(
  overview: WhiskersOverview | undefined,
  attention: ConsoleItem[],
): Timeline {
  const { projectIds } = useConsoleScope()
  const { data: firings } = useQuery({ ...alertFiringsQuery(), retry: false })

  return useMemo(
    () =>
      timelineOf({
        overview,
        firings: firings ?? null,
        attention,
        isMine: ({ projectId }) => !projectIds || !projectId || projectIds.includes(projectId),
      }),
    [overview, firings, projectIds, attention],
  )
}
