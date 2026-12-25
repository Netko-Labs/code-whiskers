import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, okSchema, STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import {
  type AlertRuleInput,
  type AlertRulePatch,
  alertCreatedSchema,
  alertFiringListSchema,
  alertPreviewSchema,
  alertRuleListSchema,
  alertRuleSchema,
} from './lib'

/** Realtime's `alerts` topic invalidates both keys under the studio root. */
export const ALERTS_KEY = 'alerts'
export const ALERT_FIRINGS_KEY = 'alert-firings'
export const ALERT_PREVIEW_KEY = 'alert-preview'

/** Keeps a list that was read fresh. One that failed is asked for again by hand, not on a timer. */
const RULES_REFETCH_MS = 60_000
/** While an alert is on its way: realtime says how it ended, this covers a closed socket. */
const SENDING_REFETCH_MS = 3_000

export const alertRulesQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, ALERTS_KEY],
    queryFn: () => fetchStudio('/alerts', alertRuleListSchema),
    refetchInterval: ({ state }) => {
      if (!state.data) return false
      const isSending = state.data.some((rule) => rule.lastFiring?.isSending)
      return isSending ? SENDING_REFETCH_MS : RULES_REFETCH_MS
    },
  })

/** `retry` is said here because the crumb reads it too, and a refresh asks as whoever read last. */
export const alertRuleQuery = (id: string) =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, ALERTS_KEY, id],
    queryFn: () => fetchStudio(`/alerts/${id}`, alertRuleSchema),
    retry: false,
  })

export const alertFiringsQuery = (ruleId?: string) =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, ALERT_FIRINGS_KEY, ruleId ?? 'all'],
    queryFn: () =>
      fetchStudio(
        ruleId ? `/alerts/firings?ruleId=${ruleId}&limit=50` : '/alerts/firings?limit=100',
        alertFiringListSchema,
      ),
    refetchInterval: ({ state }) =>
      state.data?.some((firing) => firing.isSending) ? SENDING_REFETCH_MS : false,
  })

/** Keyed by the draft itself, so an unchanged condition is answered from cache. */
export const alertPreviewQuery = (draft: AlertRuleInput | null) =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, ALERT_PREVIEW_KEY, draft],
    queryFn: () => fetchStudio('/alerts/preview', alertPreviewSchema, 'POST', draft),
    enabled: draft !== null,
    staleTime: 60_000,
    retry: false,
  })

export const createAlertRule = (input: AlertRuleInput) =>
  fetchStudio('/alerts', alertCreatedSchema, 'POST', input)

export const updateAlertRule = (id: string, patch: AlertRulePatch) =>
  fetchStudio(`/alerts/${id}`, okSchema, 'PATCH', patch)

export const deleteAlertRule = (id: string) => fetchStudio(`/alerts/${id}`, okSchema, 'DELETE')

/** Owes it again to whoever its rule tells today and has not got it. */
export const resendAlertFiring = (id: string) =>
  fetchStudio(`/alerts/firings/${id}/resend`, okSchema, 'POST', {})
