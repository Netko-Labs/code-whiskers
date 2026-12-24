import { z } from 'zod'

export const OVERVIEW_RANGES = ['24h', '7d', '30d'] as const

// The optional counts are newer than the rest: a worker deployed before them must still draw.
const overviewCountsSchema = z.object({
  events: z.number(),
  newEvents: z.number().optional(),
  newIssues: z.number(),
  regressions: z.number(),
  deployCount: z.number().optional(),
  reviews: z.number(),
  blockingReviews: z.number().optional(),
  failedReviews: z.number(),
})

const overviewDeploySchema = z.object({
  id: z.string(),
  projectId: z.string(),
  version: z.string(),
  environment: z.string(),
  deployedAt: z.coerce.date(),
})

export const whiskersOverviewSchema = z.object({
  range: z.enum(OVERVIEW_RANGES),
  stepMs: z.number(),
  series: z.array(overviewCountsSchema.extend({ bucket: z.coerce.date() })),
  deploys: z.array(overviewDeploySchema).optional(),
  totals: overviewCountsSchema.extend({ unresolved: z.number() }),
})
