import type {
  LlmFinding,
  LlmReview,
  LoopVerdict,
  ReviewContract,
} from '@code-whiskers/whiskers-domain'
import type { CheckOutput } from './github'
import type { ReviewCoverage, ReviewReport } from './render'

/** `reviewed`/`attempted` count leaf sections, so a split chunk reports each half. */
export type ChunkOutcome = {
  review: LlmReview | null
  reviewed: number
  attempted: number
}

export type ReviewOutcome = {
  review: LlmReview
  coverage: ReviewCoverage
}

export type ThreadReply = {
  author: string
  body: string
}

export type AgentReplyKind = 'fixed' | 'disagree' | 'question'

/** A coding agent's answer, posted through the App over MCP: never a human decision. */
export type AgentReply = {
  agent: string
  kind: AgentReplyKind
  body: string
}

export type AgentReplyInput = {
  pr: string
  id: string
  kind: AgentReplyKind
  message: string
  agent: string
}

/**
 * One inline comment CodeWhiskers left on this PR, and what people did with it since. The optional
 * fields come from GitHub only; a thread rebuilt from the last review's findings has none.
 */
export type PriorThread = {
  path: string
  line: number | null
  title: string
  severity: LlmFinding['severity'] | null
  isResolved: boolean
  isOutdated: boolean
  isDownvoted: boolean
  replies: ThreadReply[]
  agentReplies?: AgentReply[]
  id?: string
  url?: string
  category?: string
  fingerprint?: string
  round?: number
  isFixed?: boolean
}

export type Suppressed = {
  file: string
  title: string
  note: string | null
}

export type SettledFindings = {
  fresh: LlmFinding[]
  repeated: LlmFinding[]
  settled: LlmFinding[]
}

export type RunReviewOptions = {
  force?: boolean
}

export type ConventionFile = {
  path: string
  content: string
}

/** `deltaFrom` is the last reviewed commit when only what changed since it was read. */
export type PipelineResult = {
  report: ReviewReport
  merged: LlmReview
  deltaFrom: string | null
  loop: ClosedRound
  memoryApplied: MemoryContext['applied']
}

/** A finding with the identity it keeps across rounds. */
export type ReviewedFinding = LlmFinding & {
  fingerprint: string
  sinceRound: number
  threadUrl: string | null
}

/** Where this round leaves the fix loop. `findings` are every open one, carried blockers included. */
export type HumanReason = 'round_limit' | 'stalled'

export type CiState = 'green' | 'pending' | 'failing' | 'none'

export type LoopReadiness = {
  pr: string
  head: string
  reviewedHead: string
  isCurrentHead: boolean
  verdict: LoopVerdict
  round: number
  ci: CiState
  failingChecks: string[]
  isOpen: boolean
  isReady: boolean
}

export type ClosedRound = {
  round: number
  verdict: LoopVerdict
  humanReason: HumanReason | null
  fresh: ReviewedFinding[]
  findings: ReviewedFinding[]
  fixed: PriorThread[]
  fixedFingerprints: string[]
}

export type CheckCompletion = {
  conclusion: 'success' | 'failure' | 'cancelled' | 'action_required'
  output: CheckOutput
  /** Where GitHub sends people for more; it asks for one with `action_required`. */
  detailsUrl?: string
}

/** A verdict, or why there is none: the review broke, or it was stopped before it was done. */
export type CheckResult =
  | { report: ReviewReport; contract: ReviewContract }
  | { error: string; detailsUrl?: string }
  | { stopped: string }

/** Carried across attempts of one review, so a retry never repeats what already reached GitHub. */
export type PipelineAttempt = {
  isPosted: boolean
  /** Ends the review here if it lost its point: asked before money is spent and before posting. */
  checkpoint: (next: 'model' | 'post') => Promise<void>
}

export type HttpFailure = {
  status?: number
  statusCode?: number
}

export type GroundedFindings = {
  kept: LlmFinding[]
  outsideSlice: number
  unquoted: number
}

export type ShownLine = {
  number: number
  text: string
}

export type TypecheckOutcome = 'passed' | 'failed' | 'unknown'

export type PriorClaim = {
  file: string
  line: number | null
  title: string
}

export type VerdictInput = {
  remaining: LlmFinding[]
  priorThreads: PriorThread[]
  isComplete: boolean
}

export type ReviewVerdict = {
  verdict: LlmReview['verdict']
  stillBlocking: PriorThread[]
}

/** One entry of GitHub's `GET /pulls/{n}/files` — the fields a unified diff is rebuilt from. */
export type PrFile = {
  filename: string
  status: string
  previousFilename?: string
  patch?: string
}

export type MemoryKind = 'rule' | 'preference' | 'dont_flag' | 'context' | 'lesson'

export type MemoryNote = {
  id: string
  kind: MemoryKind
  body: string
  paths: string[]
  isRepositoryNote: boolean
  rank: number
}

export type MemoryContext = {
  text: string
  noteIds: string[]
  applied: { kind: MemoryKind; body: string }[]
  dropped: number
}

export type RepositoryIssueLike = {
  id: string
  title: string
  culprit: string
  eventCount: number
  userCount: number
  lastSeen: Date
  regressedAt: Date | null
}

export type ProductionSignal = RepositoryIssueLike & {
  file: string
  function: string | null
}

/** What the console decided for one repository, as whiskers reads it from studio. */
export type RepositorySettings = {
  isWatched: boolean
  /** A push that touches only `docsPaths` since the last review passes without a model. */
  isDocsOnlySkipped: boolean
  docsPaths: string[]
}

/** What became of a request to review a pull request's current head; `message` is for a person. */
export type ReviewRequest = {
  state: 'started' | 'running' | 'paused' | 'closed' | 'unreachable'
  message: string
}
