import { countOf } from '@/components/shared/stats'
import {
  isOver,
  isPartialReview,
  type LoopFacts,
  type ReviewedFinding,
  type RoundLine,
} from '../../../shared/review-model'
import type { ReviewThread } from '../../../shared/review-thread'
import type { SettledGroup } from '../types'
import {
  NOTHING_KNOWN,
  NOTHING_RAISED,
  NOTHING_RAISED_IN_PART,
  NOTHING_READ,
  SETTLED,
} from '../values'
import { roundName } from './rounds'

/** The findings on screen are those the pull request stands with, not those of an older push. */
export const isCurrent = ({ basis, facts }: Pick<ReviewThread, 'basis' | 'facts'>): boolean =>
  basis !== null && basis.id === facts.settled?.id

/** Every finding is dealt with, and what keeps it from merging is what no model read. */
export const isLeftToRead = ({ standing, toFix, unread }: LoopFacts): boolean =>
  (standing === 'needs_human' || standing === 'needs_changes') && toFix === 0 && unread.length > 0

const isWithdrawn = ({ finding, settledBy }: ReviewedFinding): boolean =>
  !!finding.fingerprint && !!settledBy?.withdrawnSinceLastRound?.includes(finding.fingerprint)

/** How one that is no longer open ended, beside the name of its fold. */
export function settledNote(entry: ReviewedFinding, rounds: RoundLine[]): string {
  if (entry.isDismissed) return 'dismissed'
  const lastSeen = roundName(rounds, entry.reportedBy)
  if (entry.status === 'outdated') return `last seen in ${lastSeen}`
  if (entry.status === 'answered' && !isWithdrawn(entry)) return `answered after ${lastSeen}`
  const where = entry.settledBy ? ` in ${roundName(rounds, entry.settledBy)}` : ''
  return entry.status === 'answered' ? `withdrawn${where}` : `fixed${where}`
}

export function settledGroups(entries: ReviewedFinding[]): SettledGroup[] {
  return SETTLED.map((group) => ({
    ...group,
    entries: entries.filter(({ status }) => status === group.status),
  })).filter((group) => group.entries.length > 0)
}

/** What holds the merge is work only as long as it is this push that can merge. */
export function blockersTitle(thread: Pick<ReviewThread, 'basis' | 'facts'>): string {
  if (!isCurrent(thread)) return 'Open after this push'
  return isOver(thread.facts) ? 'Left open' : 'To fix'
}

/** In the place of the findings while there are none: nobody looked yet, or all is well. */
export function noFindingsWords({ basis, facts }: Pick<ReviewThread, 'basis' | 'facts'>): string {
  if (!basis) return NOTHING_READ[facts.standing] ?? NOTHING_KNOWN
  return isPartialReview(basis.summary) ? NOTHING_RAISED_IN_PART : NOTHING_RAISED
}

/** Beside "Suggestions": that none of them is in the way, as long as there is a way. */
export function suggestionWords(count: number, isHistory: boolean): string {
  if (isHistory) return countOf(count, 'finding')
  return count === 1
    ? '1 finding, and it does not hold the merge'
    : `${count} findings, none of them holds the merge`
}
