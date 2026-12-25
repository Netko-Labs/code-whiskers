import type { RingState, Tone } from '@/components/shared/status'
import type { AlertDelivery, AlertFiringStatus } from '@/integrations/alerts-api'
import type {
  PullRequestState,
  WhiskersFinding,
  WhiskersProject,
  WhiskersReview,
} from '@/integrations/whiskers'

/** Everything `StateRing` needs; `label` is the state in words, for the reader who can't see it. */
export type RingSpec = {
  state: RingState
  tone: Tone
  label: string
  value?: number
  isNew?: boolean
}

/**
 * What a pull request waits for. unread: nobody read its newest push, and nobody is about to ·
 * needs_human: Whiskers stopped, and a person decides.
 */
export type LoopStanding =
  | Exclude<PullRequestState, 'open'>
  | 'queued'
  | 'reading'
  | 'unread'
  | 'failed'
  | 'needs_human'
  | 'blocked'
  | 'needs_changes'
  | 'mergeable'

export type LoopProgress = {
  standing: LoopStanding
  isDraft: boolean
  /** Findings that hold a merge: how many are open, of how many over all rounds. */
  toFix: number
  raised: number
}

export type RoundOutcome = Pick<WhiskersReview, 'status' | 'verdict' | 'loopVerdict'>

/** fixed: a later push settled it · answered: a person put it away · outdated: nobody looked again. */
export type FindingStatus = 'open' | 'fixed' | 'answered' | 'outdated'

export type FindingOutcome = Pick<WhiskersFinding, 'severity'> & { status: FindingStatus }

export type FiringOutcome = {
  status: AlertFiringStatus
  isSending?: boolean
  deliveries?: Pick<AlertDelivery, 'isDelivered'>[]
}

/** An API key of studio's or a client key of a project. */
export type KeyUse = {
  isShut: boolean
  lastUsedAt: Date | null
}

export type StepProgress = {
  isKnown: boolean
  isDone: boolean
}

/** What a release's ring is read from: a list row and the release page both have it. */
export type ReleaseCounts = {
  environments?: { isCurrent: boolean }[]
  newIssues: number
  newErrors?: number
  openNewIssues?: number
  openNewErrors?: number
  openRegressedIssues?: number
}

export type ProjectSignals = Pick<WhiskersProject, 'lastEventAt' | 'lastLogAt' | 'lastSpanAt'>

/** With no enabled key a project is shut, whatever it sent before. */
export type ProjectState = ProjectSignals & Pick<WhiskersProject, 'keys'>

/**
 * checking: no answer yet · waiting: nothing ever came · quiet: nothing lately · receiving: it was
 * coming in before anyone looked · arrived: it came while someone watched · unreachable: no answer.
 */
export type ArrivalState =
  | 'checking'
  | 'waiting'
  | 'quiet'
  | 'receiving'
  | 'arrived'
  | 'unreachable'
