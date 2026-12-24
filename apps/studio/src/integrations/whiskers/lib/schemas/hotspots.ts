import { z } from 'zod'

export const whiskersHotspotSchema = z.object({
  repository: z.string(),
  directory: z.string(),
  owners: z.array(z.string()).default([]),
  findings: z.number(),
  critical: z.number(),
  high: z.number(),
  medium: z.number(),
  low: z.number(),
  pullRequests: z.number(),
  lastSeen: z.coerce.date(),
})

export const whiskersHotspotListSchema = z.array(whiskersHotspotSchema)
