import type {
  LlmFinding,
  LlmReview,
  LoopVerdict,
  ReviewContract,
} from '@code-whiskers/whiskers-domain'
import type { CheckOutput } from './github'
import type { ReviewCoverage, ReviewReport } from './render'
import type { Suppression } from './suppressions'

/**
 * `reviewed`/`attempted` count leaf sections, so a split chunk reports each half; `failed` names
 * the files of the ones nobody answered for.
 */
export type ChunkOutcome = {
  review: LlmReview | null
  reviewed: number
  attempted: number
  failed: string[]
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

/**
 * A coding agent's answer, posted through the App over MCP: never a human decision. `isRefuted`
 * when the finding was checked against the code after it, and stands.
 */
export type AgentReply = {
  agent: string
  kind: AgentReplyKind
  body: string
  isRefuted?: boolean
}

/** What a second look at a disputed finding came to; `failed` when it settled nothing. */
export type RulingOutcome = 'stands' | 'withdrawn' | 'failed'

export type PastRuling = {
  outcome: RulingOutcome
  round: number
}

/**
 * What became of a thread the bot closed because the finding was dismissed in the console:
 * `closed` as it left it, or `touched` by somebody who opened or closed it since.
 */
export type ConsoleClosing = 'closed' | 'touched'

/**
 * An inline comment of ours and what people did with it. `replies`, `isResolved` and `downvotedBy`
 * count insiders only, `remarks` is what anyone else said and `closedBy` whoever resolved it;
 * `isDismissed` is the console's word, and `isReopened` is a blocker somebody opened again. The
 * other optional fields come from GitHub.
 */
export type PriorThread = {
  path: string
  line: number | null
  title: string
  severity: LlmFinding['severity'] | null
  isResolved: boolean
  closedBy?: string
  isOutdated: boolean
  replies: ThreadReply[]
  downvotedBy?: string
  remarks?: ThreadReply[]
  agentReplies?: AgentReply[]
  rulings?: PastRuling[]
  id?: string
  url?: string
  category?: string
  fingerprint?: string
  round?: number
  isFixed?: boolean
  isReopened?: boolean
  isDismissed?: boolean
  consoleClosing?: ConsoleClosing
  comment?: string
}

/** What people decided about a pull request's findings; null from whoever did not answer. */
export type Decisions = {
  threads: PriorThread[] | null
  suppressions: Suppression[] | null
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
  memorySkipped: MemoryContext['skipped']
}

/** A finding with the identity it keeps across rounds. */
export type ReviewedFinding = LlmFinding & {
  fingerprint: string
  sinceRound: number
  threadUrl: string | null
}

/** `unread`: nothing blocks, but part of the change was too long for the reviewer to read. */
export type HumanReason = 'round_limit' | 'stalled' | 'unread'

/** `unknown`: GitHub says something on the commit is not passing, and the App may not see what. */
export type CiState = 'green' | 'pending' | 'failing' | 'none' | 'unknown'

export type CommitStatuses = {
  state: string
  statuses: { context: string; state: string }[]
}

export type CiReport = {
  state: CiState
  failing: string[]
  pending: string[]
  canReadStatuses: boolean
}

/** Where the pull request itself is on GitHub, whatever its review said. */
export type PullState = 'open' | 'draft' | 'closed' | 'merged'

export type LoopReadiness = {
  pr: string
  head: string
  reviewedHead: string
  isCurrentHead: boolean
  verdict: LoopVerdict
  round: number
  ci: CiState
  failingChecks: string[]
  pendingChecks: string[]
  /** False when the App lacks "Commit statuses: read": `ci` then speaks for check runs alone. */
  canReadStatuses: boolean
  pullState: PullState
  isOpen: boolean
  isReady: boolean
}

/** Where this round leaves the fix loop. `findings` are every open one, carried blockers included. */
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

/** Its text has the whitespace squashed, so two lines compare whatever their indentation. */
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

/** One entry of GitHub's `GET /pulls/{n}/files` — the fields a unified diff is rebuilt from. */
export type PrFile = {
  filename: string
  status: string
  previousFilename?: string
  patch?: string
  changes?: number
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

export type GivenNote = Pick<MemoryNote, 'kind' | 'body'>

/** What a review is told of the team's notes, and those that apply to it but did not fit. */
export type MemoryContext = {
  text: string
  noteIds: string[]
  applied: GivenNote[]
  skipped: GivenNote[]
  skippedIds: string[]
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

/** `isWhole`: these are all there are, so a dismissal that is not among them was taken back. */
export type SuppressionList = {
  suppressions: Suppression[]
  isWhole: boolean
}

export type StudioAnswer<T> = {
  value: T
  headers: Headers
  isKnown: boolean
}

/** What became of a request to review a pull request's current head; `message` is for a person. */
export type ReviewRequest = {
  state: 'started' | 'running' | 'paused' | 'closed' | 'unreachable'
  message: string
}
