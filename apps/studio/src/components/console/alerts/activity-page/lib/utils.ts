import type { AlertFiring } from '@/integrations/alerts-api'
import type { ActivityBand, ActivitySearch, ActivitySearchInput } from './types'
import { ACTIVITY_LIMIT, DAY_BANDS, RULE_ACTIVITY_LIMIT, RULE_ID } from './values'

/** The router parses `missed=1` into a number, and hands on whatever else someone typed. */
export function parseActivitySearch(search: ActivitySearchInput): ActivitySearch {
  const rule = typeof search.rule === 'string' && RULE_ID.test(search.rule) ? search.rule : null
  return {
    ...(rule && { rule }),
    ...(String(search.missed ?? '') === '1' && { missed: '1' as const }),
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
