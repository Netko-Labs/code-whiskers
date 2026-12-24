import { z } from 'zod'

export const whiskersReviewSchema = z.object({
  id: z.string(),
  owner: z.string(),
  repo: z.string(),
  prNumber: z.number(),
  headSha: z.string(),
  headRef: z.string().nullable().default(null),
  title: z.string().nullable().default(null),
  author: z.string().nullable().default(null),
  additions: z.number().nullable().default(null),
  deletions: z.number().nullable().default(null),
  status: z.enum(['pending', 'running', 'completed', 'failed', 'superseded']),
  verdict: z.enum(['approve', 'request_changes', 'comment']).nullable(),
  summary: z.string().nullable(),
  model: z.string().nullable(),
  diffScope: z.enum(['full', 'delta', 'docs']).nullable().default(null),
  deltaFrom: z.string().nullable().default(null),
  inputTokens: z.number().nullable().default(null),
  outputTokens: z.number().nullable().default(null),
  reasoningTokens: z.number().nullable().default(null),
  createdAt: z.coerce.date(),
  completedAt: z.coerce.date().nullable(),
  findingCount: z.number().default(0),
  findingsBySeverity: z
    .object({ critical: z.number(), high: z.number(), medium: z.number(), low: z.number() })
    .default({ critical: 0, high: 0, medium: 0, low: 0 }),
})

export const whiskersFindingSchema = z.object({
  id: z.string(),
  reviewId: z.string(),
  file: z.string(),
  line: z.number().nullable(),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  category: z.string(),
  title: z.string(),
  body: z.string(),
  suggestion: z.string().nullable(),
  createdAt: z.coerce.date(),
})

export const whiskersReviewDetailSchema = z.object({
  review: whiskersReviewSchema,
  findings: z.array(whiskersFindingSchema),
})

export const whiskersReviewListSchema = z.array(whiskersReviewSchema)

export const whiskersPullRequestReviewsSchema = z.object({
  pushes: z.array(whiskersReviewSchema),
  findings: z.array(whiskersFindingSchema),
})
