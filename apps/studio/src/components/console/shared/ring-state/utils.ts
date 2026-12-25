import type { Tone } from '@/components/shared/status'
import type { AlertRule } from '@/integrations/alerts-api'
import type { Integration } from '@/integrations/studio-api'
import {
  type IssueBadge,
  type IssueMarks,
  loudestBadge,
  type WhiskersDeployEntry,
  type WhiskersIssue,
  type WhiskersProject,
  type WhiskersReview,
} from '@/integrations/whiskers'
import type { ConsoleItem, TriageStatus } from '../console-model'
import { RECEIVING_WINDOW_MS } from './constants'
import type {
  ArrivalState,
  FindingOutcome,
  FiringOutcome,
  KeyUse,
  LoopProgress,
  LoopStanding,
  ProjectSignals,
  ProjectState,
  ReleaseCounts,
  RingSpec,
  RoundOutcome,
  StepProgress,
} from './types'

const LEVEL_TONE = new Map<string, Tone>([
  ['fatal', 'error'],
  ['error', 'error'],
  ['warning', 'warning'],
])

const VERDICT_FREE = ['pending', 'running', 'superseded'] as const

const PUT_AWAY = { state: 'dashed', tone: 'neutral' } as const
const FINISHED = { state: 'closed', tone: 'resolved' } as const

const FINDING_TONE: Record<FindingOutcome['severity'], Tone> = {
  critical: 'error',
  high: 'error',
  medium: 'warning',
  low: 'neutral',
}

const LOOP_RING = {
  merged: { state: 'closed', tone: 'neutral', label: 'Merged' },
  closed: { ...PUT_AWAY, label: 'Closed' },
  unread: { ...PUT_AWAY, label: 'Not reviewed' },
  queued: { state: 'progress', tone: 'info', value: 0, label: 'Queued' },
  reading: { state: 'running', tone: 'info', label: 'Reviewing' },
  failed: { state: 'broken', tone: 'warning', label: 'Review failed' },
} as const satisfies Partial<Record<LoopStanding, RingSpec>>

/** Some are still open: grey while the loop looks after itself, amber once it takes a person. */
const LEFT_RING = {
  needs_changes: { tone: 'neutral', label: 'Findings left' },
  needs_human: { tone: 'warning', label: 'Needs a person' },
  blocked: { tone: 'error', label: 'Blocked' },
} as const satisfies Partial<Record<LoopStanding, Pick<RingSpec, 'tone' | 'label'>>>

const ROUND_RING = {
  mergeable: { ...FINISHED, label: 'Ready to merge' },
  needs_changes: { ...LEFT_RING.needs_changes, state: 'open', label: 'Changes needed' },
  blocked: { ...LEFT_RING.blocked, state: 'open' },
  needs_human: { ...LEFT_RING.needs_human, state: 'open' },
} as const satisfies Record<NonNullable<RoundOutcome['loopVerdict']>, RingSpec>

export function levelTone(level: string): Tone {
  return LEVEL_TONE.get(level) ?? 'info'
}

export const severityTone = (severity: FindingOutcome['severity']): Tone => FINDING_TONE[severity]

/** Color is for what just changed: a known open issue waits in grey. */
export function issueRing(issue: Pick<WhiskersIssue, 'status' | 'level'> & IssueMarks): RingSpec {
  if (issue.status === 'resolved') return { ...FINISHED, label: 'Resolved' }
  if (issue.status === 'archived') return { ...PUT_AWAY, label: 'Archived' }
  const tone = levelTone(issue.level)
  const isNew = issue.badges.includes('new')
  switch (loudestBadge(issue)) {
    case 'regressed':
      return { state: 'broken', tone, label: 'Regressed' }
    case 'returned':
      return { state: 'open', tone, label: 'Back from archive' }
    case 'spiking':
      return { state: 'open', tone, isNew, label: 'Spiking' }
    case 'new':
      return { state: 'open', tone, isNew, label: 'New' }
    default:
      return { state: 'open', tone: 'neutral', label: 'Open' }
  }
}

const COMEBACKS: Record<string, IssueBadge[]> = {
  regressed: ['regressed'],
  unarchived: ['returned'],
}

/** An activity entry that nobody made: the ring its issue got by it. */
export function whiskersActRing(kind: string, level = 'error'): RingSpec {
  const status = kind === 'resolved' || kind === 'archived' ? kind : 'unresolved'
  return issueRing({ status, level, badges: COMEBACKS[kind] ?? [] })
}

/** Whether the request itself failed, or only something it asked for on the way. */
export function traceRing(trace: { isRootFailed: boolean; errors: number }): RingSpec {
  if (trace.isRootFailed) return { state: 'broken', tone: 'error', label: 'Failed' }
  if (trace.errors > 0) {
    return { state: 'broken', tone: 'warning', label: 'Finished with failures' }
  }
  return { ...FINISHED, label: 'Finished' }
}

export function reviewRing(review: Pick<WhiskersReview, 'status' | 'verdict'>): RingSpec {
  if (review.status === 'failed') return { state: 'broken', tone: 'warning', label: 'Failed' }
  if (review.status === 'superseded') return { ...PUT_AWAY, label: 'Not reviewed' }
  if (review.status === 'pending') {
    return { state: 'progress', tone: 'info', value: 0, label: 'Queued' }
  }
  if (review.status === 'running') return { state: 'running', tone: 'info', label: 'Reviewing' }
  if (review.verdict === 'approve') return { ...FINISHED, label: 'Approved' }
  if (review.verdict === 'request_changes') {
    return { state: 'open', tone: 'error', label: 'Changes requested' }
  }
  return { state: 'open', tone: 'warning', label: 'Commented' }
}

/** A pull request on its way round: the arc is what is dealt with, of all that held the merge. */
export function loopRing({ standing, isDraft, toFix, raised }: LoopProgress): RingSpec {
  if (standing === 'mergeable') {
    return isDraft
      ? { state: 'closed', tone: 'neutral', label: 'Nothing left to fix' }
      : { ...FINISHED, label: 'Ready to merge' }
  }
  if (standing !== 'needs_changes' && standing !== 'needs_human' && standing !== 'blocked') {
    return LOOP_RING[standing]
  }
  const left = LEFT_RING[standing]
  return toFix > 0 && toFix < raised
    ? { ...left, state: 'progress', value: (raised - toFix) / raised }
    : { ...left, state: 'open' }
}

/** One round on its own; the ones behind the newest are history and go grey. */
export function roundRing(round: RoundOutcome, isPast = false): RingSpec {
  const { status, loopVerdict } = round
  const ring = status === 'completed' && loopVerdict ? ROUND_RING[loopVerdict] : reviewRing(round)
  return isPast ? { ...ring, tone: 'neutral' } : ring
}

/** Severity is a finding's color only while it is open. */
export function findingRing({ severity, status }: FindingOutcome): RingSpec {
  if (status === 'fixed') return { state: 'closed', tone: 'neutral', label: 'Fixed' }
  if (status === 'answered') return { ...PUT_AWAY, label: 'Answered' }
  if (status === 'outdated') return { ...PUT_AWAY, label: 'Outdated' }
  return { state: 'open', tone: severityTone(severity), label: 'Open' }
}

/** An armed rule that reaches nobody is broken, however calm its state reads. */
export function alertRing(rule: Pick<AlertRule, 'state' | 'destinationCount'>): RingSpec {
  if (rule.state === 'firing') return { state: 'broken', tone: 'error', label: 'Firing' }
  if (rule.state === 'muted') return { ...PUT_AWAY, label: 'Muted' }
  if (rule.state === 'waiting') return { ...PUT_AWAY, label: 'Waiting for a destination' }
  if (rule.destinationCount === 0) {
    return { state: 'broken', tone: 'warning', label: 'No destination' }
  }
  return { state: 'closed', tone: 'neutral', label: 'Armed' }
}

/** Whether one alert got through; a part of its destinations is an arc that long. */
export function firingRing({ status, isSending, deliveries = [] }: FiringOutcome): RingSpec {
  if (isSending) return { state: 'running', tone: 'info', label: 'Sending' }
  if (status === 'delivered') return { state: 'closed', tone: 'neutral', label: 'Delivered' }
  if (status === 'failed') return { state: 'broken', tone: 'error', label: 'Not delivered' }
  if (status === 'undelivered') return { state: 'open', tone: 'warning', label: 'No destination' }
  const reached = deliveries.filter((delivery) => delivery.isDelivered).length
  const value = deliveries.length > 0 ? reached / deliveries.length : 0.5
  return { state: 'progress', value, tone: 'warning', label: 'Partly delivered' }
}

export function destinationRing(
  destination: Pick<Integration, 'lastError' | 'lastDeliveredAt'>,
): RingSpec {
  if (destination.lastError) return { state: 'broken', tone: 'error', label: 'Failing' }
  if (destination.lastDeliveredAt) return { state: 'closed', tone: 'neutral', label: 'Working' }
  return { state: 'open', tone: 'neutral', label: 'Not used yet' }
}

/**
 * Broken while something that came back in it is unresolved, open while something it brought is.
 * A version nothing runs any more is history: what it left open waits in grey. A worker that does
 * not say what is still open leaves everything new counted as open.
 */
export function releaseRing(counts: ReleaseCounts): RingSpec {
  const { environments = [] } = counts
  const isReplaced = environments.length > 0 && !environments.some(({ isCurrent }) => isCurrent)
  if (counts.openRegressedIssues) {
    const tone = isReplaced ? 'neutral' : 'error'
    return { state: 'broken', tone, label: 'Brought issues back' }
  }
  if ((counts.openNewIssues ?? counts.newIssues) > 0) {
    const level = (counts.openNewErrors ?? counts.newErrors ?? 0) > 0 ? 'error' : 'warning'
    return { state: 'open', tone: isReplaced ? 'neutral' : level, label: 'New issues open' }
  }
  const label = counts.newIssues > 0 ? 'Nothing left open' : 'Broke nothing'
  return { state: 'closed', tone: 'neutral', label }
}

/** One place at a time runs one version: the next deploy there puts this one away. */
export function deployRing({ isActive }: Pick<WhiskersDeployEntry, 'isActive'>): RingSpec {
  return isActive
    ? { ...FINISHED, label: 'Runs there now' }
    : { ...PUT_AWAY, label: 'Replaced since' }
}

/** The newest thing a project sent, whatever it was. */
export function lastSignalAt({ lastEventAt, lastLogAt, lastSpanAt }: ProjectSignals): Date | null {
  const times = [lastEventAt, lastLogAt, lastSpanAt].flatMap((at) => (at ? [at.getTime()] : []))
  return times.length > 0 ? new Date(Math.max(...times)) : null
}

/** An error landed, yet none came from the app: the console's own test event made the issue. */
export const isOnlyTested = ({
  lastEventAt,
  issues,
}: Pick<WhiskersProject, 'lastEventAt' | 'issues'>): boolean => !lastEventAt && issues > 0

export const isReceiving = (last: Date, now = new Date()): boolean =>
  now.getTime() - last.getTime() < RECEIVING_WINDOW_MS

/** Quiet is not a fault: a project that only reports errors is quiet while nothing breaks. */
export function signalRing(last: Date | null, now = new Date()): RingSpec {
  if (!last) return { ...PUT_AWAY, label: 'Nothing received' }
  if (isReceiving(last, now)) return { ...FINISHED, label: 'Receiving' }
  return { state: 'open', tone: 'neutral', label: 'Quiet' }
}

export const isShut = ({ keys }: Pick<ProjectState, 'keys'>): boolean =>
  !keys.some((key) => key.isEnabled)

export const projectRing = (project: ProjectState, now = new Date()): RingSpec =>
  isShut(project)
    ? { ...PUT_AWAY, label: 'Every key disabled' }
    : signalRing(lastSignalAt(project), now)

/** What a key lets in; one that was shut off is put away, whatever it was used for. */
export function keyRing({ isShut, lastUsedAt }: KeyUse): RingSpec {
  if (isShut) return { ...PUT_AWAY, label: 'Refused' }
  if (lastUsedAt) return { state: 'closed', tone: 'neutral', label: 'In use' }
  return { state: 'open', tone: 'neutral', label: 'Not used yet' }
}

/** A step nobody could check is neither done nor to do. */
export function setupStepRing({ isKnown, isDone }: StepProgress): RingSpec {
  if (isDone) return { ...FINISHED, label: 'Done' }
  if (!isKnown) return { ...PUT_AWAY, label: 'Not checked' }
  return { state: 'open', tone: 'neutral', label: 'To do' }
}

/** The wait for a first event turns until something lands, then closes. */
export function arrivalRing(state: ArrivalState): RingSpec {
  if (state === 'arrived') return { ...FINISHED, label: 'Arrived' }
  if (state === 'receiving') return { ...FINISHED, label: 'Receiving' }
  if (state === 'unreachable') return { state: 'broken', tone: 'warning', label: 'Not answering' }
  return { state: 'running', tone: 'info', label: 'Waiting' }
}

/** An inbox item carries its review as words: `checks` is the status, the severity is the verdict. */
function reviewItemRing(item: ConsoleItem): RingSpec {
  if (item.badge === 'FAILED') return { state: 'broken', tone: 'warning', label: 'Review failed' }
  const status = VERDICT_FREE.find((candidate) => candidate === item.checks)
  if (status) return reviewRing({ status, verdict: null })
  if (item.severity === 'ok') return reviewRing({ status: 'completed', verdict: 'approve' })
  const verdict = item.severity === 'critical' ? 'request_changes' : 'comment'
  return reviewRing({ status: 'completed', verdict })
}

/** A triage decision outranks what the source says: done is done, snoozed is put away. */
export function itemRing(item: ConsoleItem, status?: TriageStatus): RingSpec {
  if (status?.snoozedUntil) return { ...PUT_AWAY, label: 'Snoozed' }
  if (item.issue) return issueRing(item.issue)
  if (item.alert) return alertRing(item.alert)
  if (status?.done) return { ...FINISHED, label: 'Done' }
  if (item.kind === 'review') return reviewItemRing(item)
  // A log pattern is critical while it still repeats this hour: degraded, not down.
  const isActive = item.severity === 'critical'
  return {
    state: 'open',
    tone: isActive ? 'warning' : 'neutral',
    label: isActive ? 'Active' : 'Quiet',
  }
}
