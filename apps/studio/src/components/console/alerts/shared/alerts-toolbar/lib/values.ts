import type { AlertsTabItem } from './types'

export const ALERTS_TABS: AlertsTabItem[] = [
  { key: 'rules', label: 'Rules', to: '/console/alerts' },
  { key: 'activity', label: 'Activity', to: '/console/alerts/activity' },
  { key: 'destinations', label: 'Destinations', to: '/console/alerts/destinations' },
]

/** As tall as a toolbar with a control in it: these tabs are pages, and only one of them has any. */
export const TABS_HEIGHT = 'h-[45px] @max-[60rem]/toolbar:h-11'

/**
 * In a narrow window they hold their place above the filters of that one, with a rule of their own;
 * the shared toolbar would put them under the filters.
 */
export const TABS_ABOVE_FILTERS =
  '@max-[60rem]/toolbar:order-none @max-[60rem]/toolbar:mb-0 @max-[60rem]/toolbar:shadow-[inset_0_-1px_0_var(--color-border)]'
