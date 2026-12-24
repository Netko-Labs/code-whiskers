import type { Tone } from '@/components/shared/status'
import type { AlertRule } from '@/integrations/alerts-api'
import type { Integration } from '@/integrations/studio-api'
import type { WhiskersIssue, WhiskersReview } from '@/integrations/whiskers'
import type { ConsoleItem, TriageStatus } from '../console-model'
import type { FiringOutcome, RingSpec } from './types'

const LEVEL_TONE: Record<string, Tone> = {
  fatal: 'error',
  error: 'error',
  warning: 'warning',
}

const VERDICT_FREE = ['pending', 'running', 'superseded'] as const

const PUT_AWAY = { state: 'dashed', tone: 'neutral' } as const
const FINISHED = { state: 'closed', tone: 'resolved' } as const

export function levelTone(level: string): Tone {
  return LEVEL_TONE[level] ?? 'info'
}

/** Color is for what just changed: a known open issue waits in grey. */
export function issueRing(issue: Pick<WhiskersIssue, 'status' | 'level' | 'badges'>): RingSpec {
  if (issue.status === 'resolved') return { ...FINISHED, label: 'Resolved' }
  if (issue.status === 'archived') return { ...PUT_AWAY, label: 'Archived' }
  const tone = levelTone(issue.level)
  const isNew = issue.badges.includes('new')
  if (issue.badges.includes('regressed')) return { state: 'broken', tone, label: 'Regressed' }
  if (issue.badges.includes('spiking')) return { state: 'open', tone, isNew, label: 'Spiking' }
  if (isNew) return { state: 'open', tone, isNew, label: 'New' }
  return { state: 'open', tone: 'neutral', label: 'Open' }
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

/** An armed rule that reaches nobody is broken, however calm its state reads. */
export function alertRing(
  rule: Pick<AlertRule, 'state' | 'destinationCount' | 'isWaiting'>,
): RingSpec {
  if (rule.state === 'firing') return { state: 'broken', tone: 'error', label: 'Firing' }
  if (rule.state === 'muted') {
    return { ...PUT_AWAY, label: rule.isWaiting ? 'Waiting for a destination' : 'Muted' }
  }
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
