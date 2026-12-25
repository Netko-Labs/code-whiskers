import { z } from 'zod'
import { LOOP_STATES } from '../values'

/** One wait ends here: MCP clients and proxies give up on a silent call after about a minute. */
export const WAIT_MAX_SECONDS = 45

export const PR_REF_PATTERN = /^([\w.-]+)\/([\w.-]+)#(\d+)$/
const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/

const pr = z
  .string()
  .regex(PR_REF_PATTERN, 'write the pull request as owner/repo#number')
  .describe('The pull request, as owner/repo#number')
const repo = z
  .string()
  .regex(REPO_PATTERN, 'write the repository as owner/repo')
  .describe('owner/repo')

const detail = z
  .enum(['digest', 'full'])
  .default('digest')
  .describe('digest: verdict and one line per finding; full: every field of every finding')

export const McpPrInputSchema = z.object({ pr })

export const McpFindingsInputSchema = z.object({ pr, detail })

export const McpWaitInputSchema = z.object({
  pr,
  sha: z
    .string()
    .regex(/^[0-9a-f]{7,40}$/i, 'write the commit as 7 to 40 hex characters')
    .describe('The commit you pushed; waits until it is reviewed'),
  timeoutSeconds: z
    .number()
    .positive()
    .default(WAIT_MAX_SECONDS)
    .describe(`How long this one call waits; never more than ${WAIT_MAX_SECONDS}. Call it again`),
  detail,
})
export type McpWaitInput = z.infer<typeof McpWaitInputSchema>

export const McpMergeInputSchema = z.object({
  pr,
  method: z
    .enum(['merge', 'squash', 'rebase'])
    .optional()
    .describe('Only when the repository allows several and its history does not settle it'),
  auto: z
    .boolean()
    .default(false)
    .describe(
      'Turn on GitHub auto-merge instead of waiting; only where the review check is required',
    ),
})

export const McpReplyInputSchema = z.object({
  pr,
  id: z.string().min(3).max(40).describe('The finding id from get_findings, e.g. wf_7c1e'),
  kind: z
    .enum(['fixed', 'disagree', 'question'])
    .describe(
      'fixed: point at the commit; disagree: a checker reads the code again, once per round; question: ask',
    ),
  message: z.string().trim().min(3).max(2_000),
})

export const McpMemorySearchInputSchema = z.object({
  repo,
  query: z
    .string()
    .max(500)
    .default('')
    .describe('Words to rank notes by; without them the most used come first'),
  paths: z
    .array(z.string().max(300))
    .max(50)
    .default([])
    .describe(
      'Files you are about to touch, from the root of the repository (src/cart/total.ts); keeps notes scoped to them plus repo-wide ones',
    ),
})

export const McpMemoryWriteInputSchema = z.object({
  repo,
  body: z.string().trim().min(3).max(600).describe('One to three plain sentences'),
  paths: z
    .array(z.string().trim().min(1).max(200))
    .max(10)
    .default([])
    .describe(
      'Files or folders it is about, from the root of the repository (src/cart, src/**/*.sql); none when it holds everywhere',
    ),
})

/** What a review could not read, and whether it was `no_answer` from the model or `too_long`. */
const LoopGapSchema = z.object({
  skipped: z.number(),
  total: z.number(),
  reason: z.string(),
  files: z.array(z.string()).default([]),
  more_files: z.number().optional(),
})
export type LoopGap = z.infer<typeof LoopGapSchema>

/**
 * What whiskers answers for a pull request's latest review; studio passes it through. An older worker
 * leaves the optional fields out.
 */
export const LoopReviewSchema = z
  .object({
    pr: z.string(),
    head: z.string(),
    round: z.number(),
    verdict: z.string(),
    blockers: z.array(z.record(z.string(), z.unknown())),
    suggestions: z.array(z.record(z.string(), z.unknown())).default([]),
    fixed_since_last_round: z.array(z.string()).optional(),
    withdrawn_since_last_round: z.array(z.string()).optional(),
    incomplete: LoopGapSchema.optional(),
    remarks: z.array(z.string()).optional(),
    bot_handle: z.string().optional(),
  })
  .passthrough()
export type LoopReview = z.infer<typeof LoopReviewSchema>

/** The merge brief, passed through as whiskers wrote it; `head` is the commit it speaks of. */
export const MergeBriefSchema = z.object({ head: z.string() }).passthrough()
export type MergeBrief = z.infer<typeof MergeBriefSchema>

/**
 * What whiskers answers for where the newest push of a pull request stands. `mayAskAgain`: whether
 * `request_review` starts another review of it now. An older worker leaves the optional fields out.
 */
export const LoopStatusSchema = z.object({
  pr: z.string(),
  state: z.enum(LOOP_STATES),
  head: z.string().nullable(),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  error: z.string().nullable(),
  reviewedHead: z.string().nullable(),
  verdict: z.string().nullable(),
  round: z.number().nullable(),
  blockers: z.number(),
  suggestions: z.number(),
  incomplete: LoopGapSchema.nullish(),
  openLayersBelow: z.number().optional(),
  remarks: z.array(z.string()).optional(),
  mayAskAgain: z.boolean().optional(),
  botHandle: z.string().optional(),
})
export type LoopStatus = z.infer<typeof LoopStatusSchema>
export type LoopState = LoopStatus['state']

/** Where a pull request stands by itself; an older whiskers leaves the optional fields out. */
const STANDING = {
  head: z.string(),
  isReady: z.boolean(),
  isOpen: z.boolean(),
  pullState: z.string().optional(),
  isCurrentHead: z.boolean(),
  ci: z.string(),
  failingChecks: z.array(z.string()).optional(),
  pendingChecks: z.array(z.string()).optional(),
  canReadStatuses: z.boolean().optional(),
  incomplete: LoopGapSchema.nullish(),
}

/** One that is merged with the layer above it. `verdict`: null before its first review. */
const LoopLayerSchema = z.object({
  ...STANDING,
  pr: z.string(),
  verdict: z.string().nullable(),
  isInLayerAbove: z.boolean(),
})
export type LoopLayer = z.infer<typeof LoopLayerSchema>

/** `below`: the layers that are merged with it, the lowest first. `base`: where all of them go. */
const LoopStackSchema = z.object({
  number: z.number(),
  position: z.number().nullish(),
  base: z.string(),
  below: z.array(LoopLayerSchema),
})
export type LoopStack = z.infer<typeof LoopStackSchema>

/**
 * What whiskers says about merging now: `isReady` speaks for every layer it is merged with, and
 * `restsOn` says so when the verdict is that of an earlier commit.
 */
export const LoopReadinessSchema = z
  .object({
    ...STANDING,
    verdict: z.string(),
    restsOn: z.string().optional(),
    stack: LoopStackSchema.optional(),
  })
  .passthrough()
export type LoopReadiness = z.infer<typeof LoopReadinessSchema>

/** What whiskers answers when an agent asks for another review. */
export const LoopReviewRequestSchema = z.object({ state: z.string(), message: z.string() })
export type LoopReviewRequest = z.infer<typeof LoopReviewRequestSchema>
