import { z } from 'zod'
import { LOOP_STATES } from '../values'
import { IncompleteReviewSchema, LoopVerdictSchema, PullRequestRefSchema } from './review-contract'

const LoopStateSchema = z.enum(LOOP_STATES)
export type LoopState = z.infer<typeof LoopStateSchema>

const CommitSchema = z.string().regex(/^[0-9a-f]{7,40}$/i, 'sha must be a commit')

/** `sha` is a commit the caller pushed: when it is news to the worker, GitHub is asked. */
export const LoopStatusQuerySchema = z.object({
  pr: PullRequestRefSchema,
  sha: CommitSchema.optional(),
})

/** The review of `sha`, or the latest one when that commit has none. */
export const LoopContractQuerySchema = z.object({ sha: CommitSchema.optional() })

export const LoopReviewBodySchema = z.object({ pr: PullRequestRefSchema })

const LoopStatusSchema = z.object({
  pr: z.string(),
  state: LoopStateSchema,
  /** The newest push; null when neither GitHub nor a review has named one. */
  head: z.string().nullable(),
  /** When the review of `head` was asked for, when it ended and, once it failed, why. */
  startedAt: z.date().nullable(),
  endedAt: z.date().nullable(),
  error: z.string().nullable(),
  /** Whether another review of `head` starts when an agent asks for one now. */
  mayAskAgain: z.boolean(),
  /** The last push reviewed to the end. Everything below is what that review said. */
  reviewedHead: z.string().nullable(),
  verdict: LoopVerdictSchema.nullable(),
  round: z.number().int().positive().nullable(),
  blockers: z.number().int().nonnegative(),
  suggestions: z.number().int().nonnegative(),
  incomplete: IncompleteReviewSchema.nullable(),
  /** Of its stack: a merge of this one merges them too. */
  openLayersBelow: z.number().int().nonnegative(),
  remarks: z.array(z.string()),
})
export type LoopStatus = z.infer<typeof LoopStatusSchema>
