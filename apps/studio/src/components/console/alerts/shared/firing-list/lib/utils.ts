import type { AlertDelivery, AlertFiring } from '@/integrations/alerts-api'
import { listed } from '../../rule-copy'
import type { FiringNote, FiringTarget } from './types'
import { ANSWER_VERB } from './values'

/** What fired opens in the console; without it on record, the link the notice carried decides. */
export function firingTarget(firing: AlertFiring, origin: string): FiringTarget {
  if (firing.subjectRef && firing.subjectKind === 'issue') {
    return { kind: 'issue', issueId: firing.subjectRef }
  }
  if (firing.subjectRef && firing.subjectKind === 'review') {
    return { kind: 'review', reviewId: firing.subjectRef }
  }
  if (firing.subjectRef && firing.subjectKind === 'project') {
    return { kind: 'project', projectId: firing.subjectRef }
  }
  if (!firing.url) return { kind: 'none' }
  try {
    const url = new URL(firing.url)
    return url.origin === origin
      ? { kind: 'internal', href: `${url.pathname}${url.search}` }
      : { kind: 'external', href: url.toString() }
  } catch {
    return { kind: 'none' }
  }
}

export function firstLine(text: string): string {
  return text.split('\n')[0] ?? ''
}

/** "PagerDuty bridge answered 503"; older firings stored "webhook answered 503". */
export function answerOf(name: string, error: string | null): string {
  const answer = (error ?? 'did not take it').replace(/^webhook /, '')
  return ANSWER_VERB.test(answer) ? `${name} ${answer}` : `${name}: ${answer}`
}

function noteOf(delivery: AlertDelivery, isOpening: boolean): FiringNote {
  const answer = answerOf(delivery.name, delivery.error)
  if (delivery.pendingSince) {
    return delivery.error
      ? { text: `${answer}, trying again`, tone: 'warning' }
      : { text: `${isOpening ? 'Sending' : 'sending'} to ${delivery.name}`, tone: 'neutral' }
  }
  const attempts = delivery.attempts ?? 1
  const tries = attempts > 1 ? `, ${attempts} attempts` : ''
  return { text: `${answer}${tries}`, tone: 'error' }
}

/**
 * Where an alert went, in words: who has it, then every service that did not take it and why.
 * `isOpening` when they start the line themselves instead of reading on from the rule's name.
 */
export function firingNotes(
  firing: Pick<AlertFiring, 'deliveries'>,
  isOpening = false,
): FiringNote[] {
  if (firing.deliveries.length === 0) {
    return [{ text: `${isOpening ? 'Its' : 'its'} rule had no destination`, tone: 'warning' }]
  }
  const names = firing.deliveries
    .filter((delivery) => delivery.isDelivered)
    .map((delivery) => delivery.name)
    .sort((a, b) => a.localeCompare(b))
  const rest = firing.deliveries.filter((delivery) => !delivery.isDelivered)
  if (names.length === 0) {
    return rest.map((delivery, index) => noteOf(delivery, isOpening && index === 0))
  }
  return [
    { text: `${isOpening ? 'Reached' : 'reached'} ${listed(names, 'and')}`, tone: 'neutral' },
    ...rest.map((delivery) => noteOf(delivery, false)),
  ]
}

/** Someone should have had it by now. On its first way out it is not late yet; after a refusal it is. */
export function isMissed({
  status,
  isSending,
  deliveries,
}: Pick<AlertFiring, 'status' | 'isSending' | 'deliveries'>): boolean {
  if (status === 'delivered') return false
  return !isSending || deliveries.some(({ pendingSince, error }) => pendingSince && error)
}
