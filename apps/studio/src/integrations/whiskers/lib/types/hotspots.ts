import type { z } from 'zod'
import type {
  whiskersHotspotFindingsSchema,
  whiskersHotspotPullRequestSchema,
  whiskersHotspotSchema,
} from '../schemas'

export type WhiskersHotspot = z.infer<typeof whiskersHotspotSchema>
export type WhiskersHotspotFindings = z.infer<typeof whiskersHotspotFindingsSchema>
export type WhiskersHotspotPullRequest = z.infer<typeof whiskersHotspotPullRequestSchema>
export type HotspotPlace = Pick<WhiskersHotspot, 'repository' | 'directory'>
