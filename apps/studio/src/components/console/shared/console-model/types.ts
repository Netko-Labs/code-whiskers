import type { AlertRule } from '@/integrations/alerts-api'
import type { TriageItemRef } from '@/integrations/studio-api'
import type {
  WhiskersIssue,
  WhiskersLogPattern,
  WhiskersPullRequest,
} from '@/integrations/whiskers'
import type { LoopProgress } from '../ring-state'

export type ConsoleItemKind = 'error' | 'review' | 'log' | 'alert'

/** One thing that can wait for a person, beside the row of `issue`, `pull`, `log` or `alert` it is. */
export type ConsoleItem = {
  id: string
  /** What a message calls it: `#131`, `log 3f9a1c`. */
  handle: string
  kind: ConsoleItemKind
  /** What decisions and comments are kept under; an alert has its own switch instead. */
  triage: TriageItemRef | null
  /** When it last moved. */
  at: Date
  title: string
  repository: string | null
  projectId?: string
  scopeLabel: string
  /** It waits for a person, which is what the inbox holds. */
  isWaiting: boolean
  issue?: WhiskersIssue
  /** Log patterns that only repeat the message of this issue. */
  echoes?: WhiskersLogPattern[]
  pull?: WhiskersPullRequest
  loop?: LoopProgress
  log?: WhiskersLogPattern
  alert?: AlertRule
  /** The review that speaks for a pull request, as the review pane reads it. */
  sourceId?: string
  url?: string
  diff?: string
  author?: string
}

export type ConsoleOrg = {
  login: string
  isOrganization: boolean
  /** The login, as repositories and addresses have it. All of them together have a name. */
  name: string
  meta: string
  mono: string
  tint: string
}

export type TriageBucket = 'inbox' | 'assigned' | 'snoozed'
/** One kind of item; without one a list has all of them. */
export type TriageFilter = 'errors' | 'reviews' | 'logs' | 'alerts'

/** Who took the last decision; a null name is Whiskers itself, or somebody who left. */
export type TriageDecider = {
  userId: string | null
  name: string | null
  image: string | null
}

export type TriageStatus = {
  /** Resolved, archived or marked done, and it did not move since. */
  done: boolean
  /** Set only while the snooze is still running; an expired one reads as open. */
  snoozedUntil: Date | null
  assigneeUserId: string | null
  decidedAt: Date | null
  decidedBy: TriageDecider | null
}
