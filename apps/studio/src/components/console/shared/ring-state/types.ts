import type { RingState, Tone } from '@/components/shared/status'
import type { AlertDelivery, AlertFiringStatus } from '@/integrations/alerts-api'
import type { WhiskersProject } from '@/integrations/whiskers'

/** Everything `StateRing` needs; `label` is the state in words, for the reader who can't see it. */
export type RingSpec = {
  state: RingState
  tone: Tone
  label: string
  value?: number
  isNew?: boolean
}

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
