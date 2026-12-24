import { z } from 'zod'

export const whiskersPullRequestStandingSchema = z.object({
  state: z.enum(['open', 'merged', 'closed']),
  isDraft: z.boolean(),
  closedAt: z.coerce.date().nullable(),
  mergedAt: z.coerce.date().nullable(),
})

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
  costUsd: z.number().nullish(),
  turns: z.number().nullish(),
  verifyModel: z.string().nullish(),
  createdAt: z.coerce.date(),
  completedAt: z.coerce.date().nullable(),
  findingCount: z.number().default(0),
  findingsBySeverity: z
    .object({ critical: z.number(), high: z.number(), medium: z.number(), low: z.number() })
    .default({ critical: 0, high: 0, medium: 0, low: 0 }),
  pullRequest: whiskersPullRequestStandingSchema.nullish(),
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
  fingerprint: z.string().nullish(),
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
  total: z.number().optional(),
})

export const whiskersReviewRerunSchema = z.object({
  queued: z.boolean(),
  message: z.string().optional(),
})

export const whiskersPullRequestSchema = whiskersPullRequestStandingSchema.extend({
  id: z.string(),
  owner: z.string(),
  repo: z.string(),
  number: z.number(),
  title: z.string().nullable(),
  author: z.string().nullable(),
  baseRef: z.string().nullable(),
  headRef: z.string().nullable(),
  headSha: z.string().nullable(),
  openedAt: z.coerce.date().nullable(),
  updatedAt: z.coerce.date(),
  latest: whiskersReviewSchema.nullable(),
  settled: whiskersReviewSchema.nullable(),
  pushes: z.number(),
})

/** A page of `GET /v1/pull-requests`. Without `?status=`, `latest` can be in one unknown here. */
export const whiskersPullRequestListSchema = z.object({
  pullRequests: z.array(whiskersPullRequestSchema),
  nextCursor: z.string().nullable(),
  total: z.number(),
  counts: z.object({ open: z.number(), merged: z.number(), closed: z.number() }),
})
