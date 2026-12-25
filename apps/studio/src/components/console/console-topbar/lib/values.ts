import type { Crumb } from './types'

export const TOPBAR_BUTTON =
  'focus-ring tap-area flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground'

export const SHORT_ID = 8

export const PROJECTS_PATH = '/console/projects'
export const SETTINGS_PATH = '/console/settings/general'

export const ALERTS_PATH = '/console/alerts'

export const REVIEW_PATH = /^\/console\/reviews\/([^/]+)/
export const RULE_PATH = /^\/console\/alerts\/([^/]+)/

/** The pages under /console/alerts; any other segment is a rule id. */
export const ALERT_CRUMBS = new Map<string, Crumb>([
  ['activity', { label: 'Activity', isHeading: true }],
  ['destinations', { label: 'Destinations', isHeading: true }],
  ['new', { label: 'New rule' }],
])
