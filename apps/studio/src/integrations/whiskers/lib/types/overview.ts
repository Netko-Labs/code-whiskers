import type { z } from 'zod'
import type { OVERVIEW_RANGES, whiskersOverviewSchema } from '../schemas'
import type { ProjectScope } from './projects'

export type WhiskersOverview = z.infer<typeof whiskersOverviewSchema>
export type OverviewRange = (typeof OVERVIEW_RANGES)[number]

/** `repository` or `owner` scopes reviews; project ids scope everything else. */
export type OverviewParams = {
  range: OverviewRange
  /** `getTimezoneOffset()`: a daily bucket is the reader's day. */
  offset: number
  projectIds?: ProjectScope
  repository?: string | null
  owner?: string | null
}
