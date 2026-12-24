import type { AlertsTabItem } from './types'

export const ALERTS_TABS: AlertsTabItem[] = [
  { key: 'rules', label: 'Rules', to: '/console/alerts' },
  { key: 'activity', label: 'Activity', to: '/console/alerts/activity' },
  { key: 'destinations', label: 'Destinations', to: '/console/alerts/destinations' },
]

/**
 * These tabs are pages, and only one of them has filters: in a narrow window they hold their place
 * above those, with a rule of their own, where the shared toolbar would put them underneath.
 */
export const TABS_ABOVE_FILTERS =
  '@max-[60rem]/toolbar:order-none @max-[60rem]/toolbar:mb-0 @max-[60rem]/toolbar:shadow-[inset_0_-1px_0_var(--color-border)]'
