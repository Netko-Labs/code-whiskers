import { z } from 'zod'

const LOOP_VERDICTS = ['mergeable', 'needs_changes', 'blocked', 'needs_human'] as const

/** One this bundle does not know leaves the review with the verdict GitHub was given. */
export const whiskersLoopVerdictSchema = z.enum(LOOP_VERDICTS).nullish().catch(null)

export const whiskersSeverityCountsSchema = z.object({
  critical: z.number(),
  high: z.number(),
  medium: z.number(),
  low: z.number(),
})

export const whiskersNoteSchema = z.object({ kind: z.string(), body: z.string() })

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
  baseRef: z.string().nullish(),
  title: z.string().nullable().default(null),
  author: z.string().nullable().default(null),
  additions: z.number().nullable().default(null),
  deletions: z.number().nullable().default(null),
  status: z.enum(['pending', 'running', 'completed', 'failed', 'superseded']),
  verdict: z.enum(['approve', 'request_changes', 'comment']).nullable(),
  loopVerdict: whiskersLoopVerdictSchema,
  round: z.number().nullish(),
  fixedSinceLastRound: z.array(z.string()).optional(),
  withdrawnSinceLastRound: z.array(z.string()).optional(),
  memoryApplied: z.array(whiskersNoteSchema).optional(),
  memorySkipped: z.array(whiskersNoteSchema).optional(),
  unreadFiles: z.array(z.string()).optional(),
  remarks: z.array(z.string()).optional(),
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
  startedAt: z.coerce.date().nullish(),
  completedAt: z.coerce.date().nullable(),
  findingCount: z.number().default(0),
  findingsBySeverity: whiskersSeverityCountsSchema.default({
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  }),
  pullRequest: whiskersPullRequestStandingSchema.nullish(),
})

/** The worker leaves out what this bundle cannot parse, such as a status added after the tab opened. */
export const KNOWN_REVIEW_STATUSES = whiskersReviewSchema.shape.status.options.join(',')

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
  doneWhen: z.string().nullish(),
  evidence: z.string().nullish(),
  sinceRound: z.number().nullish(),
  threadUrl: z.string().nullish(),
  recheck: z.string().nullish(),
  recheckReason: z.string().nullish(),
  dismissedAs: z.array(z.string()).optional(),
  createdAt: z.coerce.date(),
})

/** Answered on GitHub after its review; `by` as far as GitHub says who. */
export const whiskersAnsweredFindingSchema = whiskersFindingSchema.extend({
  answer: z.object({ how: z.string(), by: z.string().nullable() }),
})

export const whiskersReviewListSchema = z.array(whiskersReviewSchema)

const RERUN_STATES = ['started', 'running', 'paused', 'closed', 'unreachable'] as const

/** What came of asking for a review again. Older workers sent no message, or no state with a no. */
export const whiskersRerunAnswerSchema = z.object({
  state: z.enum(RERUN_STATES).default('started'),
  message: z.string().optional(),
})

/** One row of `GET /v1/repositories`: a repository that was reviewed, and its newest review. */
export const whiskersReviewedRepositorySchema = z.object({
  owner: z.string(),
  repo: z.string(),
  lastReview: whiskersReviewSchema,
})

export const whiskersReviewedRepositoryListSchema = z.array(whiskersReviewedRepositorySchema)
