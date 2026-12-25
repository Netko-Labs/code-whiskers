import type { z } from 'zod'
import type { whiskersHotspotPullRequestSchema, whiskersHotspotSchema } from '../schemas'

export type WhiskersHotspot = z.infer<typeof whiskersHotspotSchema>
export type WhiskersHotspotPullRequest = z.infer<typeof whiskersHotspotPullRequestSchema>
export type HotspotPlace = Pick<WhiskersHotspot, 'repository' | 'directory'>
