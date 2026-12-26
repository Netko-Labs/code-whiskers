import type { ReactNode } from 'react'

export type AlertsTab = 'rules' | 'activity' | 'destinations'

export type AlertsTabItem = {
  key: AlertsTab
  label: string
  to: '/console/alerts' | '/console/alerts/activity' | '/console/alerts/destinations'
}

export type AlertCounts = Partial<Record<AlertsTab, number>> & {
  firing: number | undefined
  failing: number | undefined
  /** Nothing anywhere, so there is nothing to narrow either. */
  isBare: boolean
}

export type AlertsToolbarProps = {
  tab: AlertsTab
  /** False where a link named one rule: that shows whatever is picked. */
  isScoped?: boolean
  /** Filters of this tab. */
  children?: ReactNode
}
