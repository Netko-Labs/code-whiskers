import { z } from 'zod'
import { LOOP_VERDICTS } from '../values'

export const LoopVerdictSchema = z.enum(LOOP_VERDICTS)
export type LoopVerdict = z.infer<typeof LoopVerdictSchema>

/**
 * One open finding as a coding agent reads it; `id` is stable across rounds. One that was checked
 * again, as a blocker of an earlier round is and one an agent disputes, says what came of it:
 * `still_missing` is what the code lacks, or `not_checked` why nobody could tell. `explanation` and
 * `proposed_fix` are the reviewer's own words, left out of a check run, where the room is small.
 */
const ContractFindingSchema = z.object({
  id: z.string(),
  since_round: z.number().int().positive(),
  file: z.string(),
  line: z.number().int().positive().nullable(),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  title: z.string(),
  done_when: z.string().nullable(),
  evidence: z.string().nullable(),
  explanation: z.string().optional(),
  proposed_fix: z.string().optional(),
  thread: z.url().nullable(),
  still_missing: z.string().optional(),
  not_checked: z.string().optional(),
})
export type ContractFinding = z.infer<typeof ContractFindingSchema>

/**
 * What a review went without: `skipped` of `total` sections of the diff, which are of `files` and,
 * where that list would grow too long, of `more_files` others. `no_answer`: the model failed on them,
 * and another review reads them. `too_long`: no review does.
 */
export const IncompleteReviewSchema = z.object({
  skipped: z.number().int().positive(),
  total: z.number().int().positive(),
  reason: z.enum(['no_answer', 'too_long']),
  files: z.array(z.string()),
  more_files: z.number().int().positive().optional(),
})
export type IncompleteReview = z.infer<typeof IncompleteReviewSchema>

/**
 * What the latest completed review says about a PR: the reviewer's half of the fix loop. A withdrawn
 * blocker is one that a later check of the code found to be wrong. `incomplete` is there only when
 * part of the change was not read, and `remarks` when there is more to know about what the reviewer
 * went without: a sentence each, like the files that the repository does not have reviewed.
 */
export const ReviewContractSchema = z.object({
  pr: z.string(),
  head: z.string(),
  round: z.number().int().positive(),
  verdict: LoopVerdictSchema,
  blockers: z.array(ContractFindingSchema),
  suggestions: z.array(ContractFindingSchema),
  fixed_since_last_round: z.array(z.string()),
  withdrawn_since_last_round: z.array(z.string()).optional(),
  incomplete: IncompleteReviewSchema.optional(),
  remarks: z.array(z.string()).optional(),
})
export type ReviewContract = z.infer<typeof ReviewContractSchema>

export const PullRequestParamSchema = z.object({
  owner: z.string().min(1).max(100),
  repo: z.string().min(1).max(100),
  number: z.coerce.number().int().positive(),
})

const PR_REF_PATTERN = /^([\w.-]+)\/([\w.-]+)#(\d+)$/

/** `owner/repo#number`, read into its parts. */
export const PullRequestRefSchema = z
  .string()
  .regex(PR_REF_PATTERN, 'pr must be owner/repo#number')
  .transform((value) => {
    const [, owner = '', repo = '', number = ''] = PR_REF_PATTERN.exec(value) ?? []
    return { owner, repo, prNumber: Number(number) }
  })

/** Studio → whiskers: a coding agent answering one finding, posted on its thread. */
export const AgentReplyBodySchema = z.object({
  pr: PullRequestRefSchema,
  id: z.string().min(3).max(40),
  kind: z.enum(['fixed', 'disagree', 'question']),
  message: z.string().trim().min(3).max(2_000),
  agent: z.string().trim().min(1).max(100),
})
export type AgentReplyBody = z.infer<typeof AgentReplyBodySchema>

/**
 * Studio → whiskers: a human decided about a finding in the console, dismissing it or bringing it
 * back. Without the finding's name every recent pull request of the repository is looked at.
 */
export const RecomputeBodySchema = z
  .object({
    repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
    file: z.string().min(1).max(500).optional(),
    title: z.string().min(1).max(500).optional(),
  })
  .refine(({ file, title }) => (file === undefined) === (title === undefined), {
    message: 'file and title name a finding together',
  })
export type RecomputeBody = z.infer<typeof RecomputeBodySchema>

export const MERGE_METHODS = ['merge', 'squash', 'rebase'] as const

/** Studio → whiskers: merge a pull request studio already cleared (key scope, agent merge, readiness). */
export const AgentMergeBodySchema = z.object({
  pr: PullRequestRefSchema,
  method: z.enum(MERGE_METHODS).optional(),
  isAuto: z.boolean().default(false),
  /** The head studio checked; GitHub refuses the merge if a newer push landed since. */
  head: z.string().min(7).max(40).optional(),
})
export type AgentMergeBody = z.infer<typeof AgentMergeBodySchema>
