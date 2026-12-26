import type { AlertCounts, AlertsTab } from './types'

/** Activity says it in its own filter, so only the other two need words beside their name. */
export function troubleOf(tab: AlertsTab, counts: AlertCounts): string | null {
  if (tab === 'rules' && counts.firing) return `${counts.firing} firing`
  if (tab === 'destinations' && counts.failing) return `${counts.failing} failing`
  return null
}
