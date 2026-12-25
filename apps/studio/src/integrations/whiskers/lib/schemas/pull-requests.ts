import { z } from 'zod'
import {
  whiskersFindingSchema,
  whiskersLoopVerdictSchema,
  whiskersPullRequestStandingSchema,
  whiskersReviewSchema,
  whiskersSeverityCountsSchema,
} from './reviews'

export const PULL_REQUEST_BANDS = ['needs_you', 'in_loop', 'ready', 'unread'] as const

/** GitHub's last word on one pull request, and what it waits for. */
export const whiskersPullSchema = whiskersPullRequestStandingSchema.extend({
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
  band: z.enum(PULL_REQUEST_BANDS).nullish().catch(null),
})

const whiskersRoundSchema = z.object({
  reviewId: z.string(),
  round: z.number(),
  verdict: whiskersLoopVerdictSchema,
})

export const whiskersPullRequestSchema = whiskersPullSchema.extend({
  latest: whiskersReviewSchema.nullable(),
  settled: whiskersReviewSchema.nullable(),
  rounds: z.array(whiskersRoundSchema).default([]),
  open: whiskersSeverityCountsSchema.optional(),
  raised: z.number().optional(),
  pushes: z.number(),
})

/** A page of `GET /v1/pull-requests`. Without `?status=`, `latest` can be in one unknown here. */
export const whiskersPullRequestListSchema = z.object({
  pullRequests: z.array(whiskersPullRequestSchema),
  nextCursor: z.string().nullable(),
  total: z.number(),
  counts: z.object({ open: z.number(), merged: z.number(), closed: z.number() }),
  bands: z
    .object({
      needs_you: z.number(),
      in_loop: z.number(),
      ready: z.number(),
      unread: z.number(),
    })
    .nullish(),
})

export const whiskersPullRequestReviewsSchema = z.object({
  pull: whiskersPullSchema.nullish(),
  pushes: z.array(whiskersReviewSchema),
  findings: z.array(whiskersFindingSchema),
  total: z.number().optional(),
  botHandle: z.string().optional(),
})
