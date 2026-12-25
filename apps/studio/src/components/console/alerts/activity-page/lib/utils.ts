import type { AlertFiring } from '@/integrations/alerts-api'
import { isUuid } from '@/shared/uuid'
import type { ActivityBand, ActivitySearch, ActivitySearchInput } from './types'
import { ACTIVITY_LIMIT, DAY_BANDS, RULE_ACTIVITY_LIMIT } from './values'

/**
 * The router parses `missed=1` into a number, and lays what this returns over the address as it was
 * typed: a filter left out here would come back unread. The API would only refuse a rule that is no
 * id.
 */
export function parseActivitySearch(search: ActivitySearchInput): ActivitySearch {
  return {
    rule: typeof search.rule === 'string' && isUuid(search.rule) ? search.rule : undefined,
    missed: String(search.missed ?? '') === '1' ? '1' : undefined,
  }
}

function bandOf(at: Date, now: Date): string {
  const band = DAY_BANDS.find(
    ({ daysAgo }) => at >= new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo),
  )
  return band?.label ?? 'Earlier'
}

/** Newest first in, so the bands come out in order. */
export function bandsOf(firings: AlertFiring[], now = new Date()): ActivityBand[] {
  const bands: ActivityBand[] = []
  for (const firing of firings) {
    const label = bandOf(firing.createdAt, now)
    const last = bands.at(-1)
    if (last?.label === label) last.firings.push(firing)
    else bands.push({ label, firings: [firing] })
  }
  return bands
}

/** What the end of the list means: everything there is, or as much as one page holds. */
export function reachText(total: number, isOneRule: boolean): string {
  const limit = isOneRule ? RULE_ACTIVITY_LIMIT : ACTIVITY_LIMIT
  const kept = 'Alerts are kept for 90 days.'
  return total < limit ? kept : `The newest ${limit}. ${kept}`
}
