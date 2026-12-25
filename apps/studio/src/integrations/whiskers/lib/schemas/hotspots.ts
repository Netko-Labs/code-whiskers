import { z } from 'zod'
import { whiskersFindingSchema, whiskersPullRequestStandingSchema } from './reviews'

export const whiskersHotspotSchema = z.object({
  repository: z.string(),
  directory: z.string(),
  owners: z.array(z.string()).default([]),
  isOwnerKnown: z.boolean().default(true),
  findings: z.number(),
  critical: z.number(),
  high: z.number(),
  medium: z.number(),
  low: z.number(),
  pullRequests: z.number(),
  lastSeen: z.coerce.date(),
})

export const whiskersHotspotListSchema = z.array(whiskersHotspotSchema)

const raisedFindingSchema = whiskersFindingSchema
  .pick({ id: true, file: true, line: true, severity: true, title: true })
  .extend({ isOpen: z.boolean() })

export const whiskersHotspotPullRequestSchema = z.object({
  number: z.number(),
  title: z.string().nullable(),
  state: whiskersPullRequestStandingSchema.shape.state.nullable(),
  reviewId: z.string(),
  findings: z.array(raisedFindingSchema),
})

/** `GET /v1/hotspots/findings`: what one row of the hotspots counted. */
export const whiskersHotspotFindingsSchema = z.object({
  total: z.number(),
  pullRequests: z.array(whiskersHotspotPullRequestSchema),
})
