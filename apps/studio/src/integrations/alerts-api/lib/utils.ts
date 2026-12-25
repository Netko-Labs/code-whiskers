import type { AlertFiringsFilter } from './types'

/** The newest, as many as a page lists: fewer beside a rule than for a whole place. */
export function firingsPath({ projectIds, ...filter }: AlertFiringsFilter): string {
  const asked = new URLSearchParams({ limit: filter.ruleId ? '50' : '100' })
  for (const [key, value] of Object.entries({ ...filter, projectIds: projectIds?.join(',') })) {
    if (value) asked.set(key, value)
  }
  return `/alerts/firings?${asked}`
}
