import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { whiskersInstanceQuery } from '@/integrations/whiskers'
import {
  countSources,
  inboxItems,
  useConsoleItems,
  useTriageRecords,
} from '../../../shared/console-data'
import { isInScope, useConsoleScope } from '../../../shared/console-scope'
import { useRetryFailed } from '../../../shared/failed-reads'
import { useOutage } from '../../../shared/outage'
import { useIsRevealed } from '../../../shared/reveal'
import type { OverviewSignals } from '../types'
import { gapsOf, rankAttention } from '../utils'

/** What is true right now, from the same lists the inbox reads, and which of them did not answer. */
export function useOverviewSignals(): OverviewSignals {
  const scope = useConsoleScope()
  const { items, now, sources, beyond } = useConsoleItems(scope)
  const records = useTriageRecords()
  const rules = useQuery({ ...alertRulesQuery(), retry: false }).data
  const instance = useQuery({ ...whiskersInstanceQuery(), retry: false })
  const outage = useOutage()
  const isScoped = scope.value !== null

  const gaps = useMemo(
    () => gapsOf(sources, countSources({ isScoped }), outage),
    [sources, isScoped, outage],
  )
  const isRevealed = useIsRevealed(gaps.waiting.length > 0 || instance.isPending)
  const retry = useRetryFailed()

  return useMemo(() => {
    const open = inboxItems(items, records, scope, now)
    const countRules = (state: 'firing' | 'armed') =>
      rules
        ? rules.filter((rule) => rule.state === state && isInScope(scope, { alert: rule })).length
        : null
    return {
      attention: rankAttention(open),
      count: open.length + (beyond.count ?? 0),
      gaps,
      alertsFiring: countRules('firing'),
      alertsArmed: countRules('armed'),
      isLoading: !isRevealed,
      retry,
    }
  }, [items, now, beyond, records, scope, rules, gaps, isRevealed, retry])
}
