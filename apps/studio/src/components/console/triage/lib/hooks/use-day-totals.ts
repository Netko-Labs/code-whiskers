import { useQuery } from '@tanstack/react-query'
import { type WhiskersOverview, whiskersOverviewQuery } from '@/integrations/whiskers'
import { CLOCK_REFRESH_MS } from '../../../shared/console-data'
import type { ConsoleScope } from '../../../shared/console-scope'
import { refreshEvery } from '../../../shared/failed-reads'

/** What came in during the last 24 hours; undefined until, and unless, the worker says. */
export function useDayTotals(scope: ConsoleScope): WhiskersOverview['totals'] | undefined {
  const { data, isPlaceholderData } = useQuery({
    ...whiskersOverviewQuery({
      range: '24h',
      offset: new Date().getTimezoneOffset(),
      projectIds: scope.projectIds,
      repository: scope.repository,
      owner: scope.organization,
    }),
    refetchInterval: refreshEvery(CLOCK_REFRESH_MS),
    retry: false,
  })
  return isPlaceholderData ? undefined : data?.totals
}
