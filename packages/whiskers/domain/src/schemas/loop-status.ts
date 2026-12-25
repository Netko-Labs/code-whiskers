import { z } from 'zod'
import { LOOP_STATES } from '../values'
import { IncompleteReviewSchema, LoopVerdictSchema } from './review-contract'

export const LoopStateSchema = z.enum(LOOP_STATES)
export type LoopState = z.infer<typeof LoopStateSchema>

const PR_REF_PATTERN = /^([\w.-]+)\/([\w.-]+)#(\d+)$/

/** `owner/repo#number`, read into its parts. */
export const PullRequestRefSchema = z
  .string()
  .regex(PR_REF_PATTERN, 'pr must be owner/repo#number')
  .transform((value) => {
    const [, owner = '', repo = '', number = ''] = PR_REF_PATTERN.exec(value) ?? []
    return { owner, repo, prNumber: Number(number) }
  })

const CommitSchema = z.string().regex(/^[0-9a-f]{7,40}$/i, 'sha must be a commit')

/** `sha` is a commit the caller pushed: when it is news to the worker, GitHub is asked. */
export const LoopStatusQuerySchema = z.object({
  pr: PullRequestRefSchema,
  sha: CommitSchema.optional(),
})

/** The review of `sha`, or the latest one when that commit has none. */
export const LoopContractQuerySchema = z.object({ sha: CommitSchema.optional() })

export const LoopReviewBodySchema = z.object({ pr: PullRequestRefSchema })

export const LoopStatusSchema = z.object({
  pr: z.string(),
  state: LoopStateSchema,
  /** The newest push; null when neither GitHub nor a review has named one. */
  head: z.string().nullable(),
  /** When the review of `head` was asked for, when it ended and, once it failed, why. */
  startedAt: z.date().nullable(),
  endedAt: z.date().nullable(),
  error: z.string().nullable(),
  /** The last push reviewed to the end. Everything below is what that review said. */
  reviewedHead: z.string().nullable(),
  verdict: LoopVerdictSchema.nullable(),
  round: z.number().int().positive().nullable(),
  blockers: z.number().int().nonnegative(),
  suggestions: z.number().int().nonnegative(),
  incomplete: IncompleteReviewSchema.nullable(),
})
export type LoopStatus = z.infer<typeof LoopStatusSchema>
