import { isPartialReview, type ReviewedFinding, type RoundLine } from '../../../shared/review-model'
import { type ReviewThread, roundName } from '../../../shared/review-thread'
import type { SettledGroup } from '../types'
import {
  NOTHING_KNOWN,
  NOTHING_RAISED,
  NOTHING_RAISED_IN_PART,
  NOTHING_READ,
  SETTLED,
} from '../values'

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

/** In the place of the findings while there are none: nobody looked yet, or all is well. */
export function noFindingsWords({ basis, facts }: Pick<ReviewThread, 'basis' | 'facts'>): string {
  if (!basis) return NOTHING_READ[facts.standing] ?? NOTHING_KNOWN
  return isPartialReview(basis.summary) ? NOTHING_RAISED_IN_PART : NOTHING_RAISED
}
