import { DAY_MS } from '@/shared/format-date'

export const CONNECTION_PATHS = [
  '/console/settings/github',
  '/console/repositories',
  '/console/projects',
  '/console/projects/new',
  '/console/services',
  '/console/alerts/destinations',
  '/console/settings/api-keys',
] as const

export const LAST_DAY = { sinceMs: DAY_MS }
