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
import { useConsoleStore } from '../../../use-console-store'
import type { OverviewSignals } from '../types'
import { gapsOf, rankAttention } from '../utils'
import { useIsRevealed } from './use-is-revealed'

/** What is true right now, from the same lists the inbox reads, and which of them did not answer. */
export function useOverviewSignals(): OverviewSignals {
  const { items, sources } = useConsoleItems()
  const records = useTriageRecords()
  const scope = useConsoleScope()
  const orgLogin = useConsoleStore((s) => s.orgLogin)
  const rules = useQuery({ ...alertRulesQuery(), retry: false }).data
  const instance = useQuery({ ...whiskersInstanceQuery(), retry: false })
  const isScoped = scope.value !== null

  const gaps = useMemo(() => gapsOf(sources, countSources({ isScoped })), [sources, isScoped])
  const isRevealed = useIsRevealed(gaps.waiting.length > 0 || instance.isPending)
  const retry = useRetryFailed()

  return useMemo(() => {
    const open = inboxItems(items, records, orgLogin).filter((item) => isInScope(scope, item))
    const countRules = (state: 'firing' | 'armed') =>
      rules
        ? rules.filter((rule) => rule.state === state && isInScope(scope, { alert: rule })).length
        : null
    return {
      attention: rankAttention(open),
      gaps,
      alertsFiring: countRules('firing'),
      alertsArmed: countRules('armed'),
      isLoading: !isRevealed,
      retry,
    }
  }, [items, records, scope, orgLogin, rules, gaps, isRevealed, retry])
}
