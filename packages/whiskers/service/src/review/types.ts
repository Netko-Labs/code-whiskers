import type {
  Finding,
  IncompleteReview,
  LlmFinding,
  LlmReview,
  LoopVerdict,
  Review,
  ReviewContract,
} from '@code-whiskers/whiskers-domain'
import type { RepositoryIssue } from '../queries'
import type { MemoryKind } from '../shared/bot'
import type { CheckOutput } from './github'
import type { RuledThread } from './recheck'
import type { ReviewCoverage, ReviewReport } from './render'
import type { PastRuling } from './ruling'
import type { Suppression } from './suppressions'

/** The commit a review reads; an agentic provider checks it out, a single-shot one ignores it. */
export type ReviewCommit = {
  owner: string
  repo: string
  headSha: string
}

/**
 * `reviewed`/`attempted` count leaf sections, so a split chunk reports each half; `failed` names
 * the files of the ones nobody answered for, and `reasons` why, fit to be shown.
 */
export type ChunkOutcome = {
  review: LlmReview | null
  reviewed: number
  attempted: number
  failed: string[]
  reasons: string[]
}

export type ReviewOutcome = {
  review: LlmReview
  coverage: ReviewCoverage
}

/** What the bot's own review on GitHub says; the loop's verdict is another one. */
export type PostedVerdict = NonNullable<Review['verdict']>

export type ThreadReply = {
  author: string
  body: string
}

export type AgentReplyKind = 'fixed' | 'disagree' | 'question'

/**
 * A coding agent's answer, posted through the App over MCP: never a human decision. `isRefuted`: the
 * finding was checked since, and stands. `isWaiting`: nobody has checked what it claims, and with
 * `hasHeard` it was told so.
 */
export type AgentReply = {
  agent: string
  kind: AgentReplyKind
  body: string
  isRefuted?: boolean
  isWaiting?: boolean
  hasHeard?: boolean
}

/**
 * What became of a thread the bot closed because the finding was dismissed in the console:
 * `closed` as it left it, or `touched` by somebody who opened or closed it since.
 */
export type ConsoleClosing = 'closed' | 'touched'

/**
 * An inline comment of ours and what insiders did with it; `remarks` and `closedBy` are anybody's.
 * `ignoredAt`: their last 👎 or `ignore`; `isDismissed`: in the console; `isReopened`: open again.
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
  ignoredAt?: string
  remarks?: ThreadReply[]
  agentReplies?: AgentReply[]
  rulings?: PastRuling[]
  id?: string
  url?: string
  category?: string
  fingerprint?: string
  round?: number
  isFixed?: boolean
  isWithdrawn?: boolean
  isExplained?: boolean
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

/** A finding with the identity it keeps across rounds, and how the check of an earlier one ended. */
export type ReviewedFinding = LlmFinding & {
  fingerprint: string
  sinceRound: number
  threadUrl: string | null
  recheck?: Finding['recheck']
  recheckReason?: string | null
}

/** `unread`: nothing blocks, but part of the change was too long for the reviewer to read. */
export type HumanReason = 'round_limit' | 'stalled' | 'unread'

/** `unknown`: GitHub says something on the commit is not passing, and the App may not see what. */
type CiState = 'green' | 'pending' | 'failing' | 'none' | 'unknown'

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
  incomplete: IncompleteReview | null
  ci: CiState
  failingChecks: string[]
  pendingChecks: string[]
  /** False when the App lacks "Commit statuses: read": `ci` then speaks for check runs alone. */
  canReadStatuses: boolean
  pullState: PullState
  isOpen: boolean
  isReady: boolean
}

/**
 * Where this round leaves the fix loop. `findings` are every open one, carried blockers included;
 * `ruled` are the earlier blockers, those let go of too.
 */
export type ClosedRound = {
  round: number
  verdict: LoopVerdict
  humanReason: HumanReason | null
  fresh: ReviewedFinding[]
  findings: ReviewedFinding[]
  ruled: RuledThread[]
  fixedFingerprints: string[]
  withdrawnFingerprints: string[]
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

export type ProductionSignal = RepositoryIssue & {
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

/** `status` is null when studio did not answer at all. */
export type StudioWrite = { isDone: boolean; status: number | null; value: unknown }

export type StudioAnswer<T> = {
  value: T
  headers: Headers
  isKnown: boolean
}

/** `whole`: all of the pull request. `leftover`: what the last review of the same commit missed. */
export type RequestScope = 'whole' | 'leftover'

/** What became of a request to review a pull request's current head; `message` is for a person. */
export type ReviewRequest = {
  state: 'started' | 'running' | 'paused' | 'closed' | 'unreachable'
  message: string
}
