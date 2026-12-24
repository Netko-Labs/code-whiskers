import type { ReactNode } from 'react'

export type AlertsTab = 'rules' | 'activity' | 'destinations'

export type AlertsTabItem = {
  key: AlertsTab
  label: string
  to: '/console/alerts' | '/console/alerts/activity' | '/console/alerts/destinations'
}

export type AlertCounts = Partial<Record<AlertsTab, number>> & {
  firing: number
  failing: number
}

export type AlertsToolbarProps = {
  tab: AlertsTab
  /** Filters of this tab, on the right. */
  children?: ReactNode
}
