import type { WhiskersAnsweredFinding } from '@/integrations/whiskers'
import { isPartialReview, type ReviewedFinding, type RoundLine } from '../../../shared/review-model'
import { type ReviewThread, roundName } from '../../../shared/review-thread'
import type { SettledGroup } from '../types'
import {
  NOTHING_KNOWN,
  NOTHING_OPEN,
  NOTHING_OPEN_IN_PART,
  NOTHING_READ,
  NOTHING_READ_BY_THEN,
  SETTLED,
} from '../values'

/** Whiskers looked at the code again and took it back; anything else that is answered, nobody did. */
export const isWithdrawn = ({ finding, settledBy }: ReviewedFinding): boolean =>
  !!finding.fingerprint && !!settledBy?.withdrawnSinceLastRound?.includes(finding.fingerprint)

/** The worker's note on an `ignore` or a 👎, without the reason, which stands in the opened row. */
const IGNORED_BY = /^ignored on GitHub by @[^\s:]+/

/** A deleted comment is nobody's answer; a way of a newer worker is an answer like any other. */
function answerWords({ how, by }: WhiskersAnsweredFinding['answer']): string {
  if (how === 'gone') return 'comment deleted on GitHub'
  const what = how === 'resolved' ? 'resolved' : 'answered'
  return `${what} on GitHub${by ? ` by @${by}` : ''}`
}

/** How one that is no longer open ended, beside the name of its fold. */
export function settledNote(entry: ReviewedFinding, rounds: RoundLine[]): string {
  const { status, reportedBy, settledBy } = entry
  const { answer } = entry.finding
  if (entry.isDismissed) return entry.dismissal?.match(IGNORED_BY)?.[0] ?? 'dismissed'
  const lastSeen = roundName(rounds, reportedBy)
  if (status === 'outdated') return `last seen in ${lastSeen}`
  const where = settledBy ? ` in ${roundName(rounds, settledBy)}` : ''
  if (status === 'fixed') return `fixed${where}`
  if (!isWithdrawn(entry)) return answer ? answerWords(answer) : `answered after ${lastSeen}`
  const objector = answer?.how === 'withdrawn' && answer.by
  return objector ? `withdrawn after an objection from ${objector}` : `withdrawn${where}`
}

export function settledGroups(entries: ReviewedFinding[]): SettledGroup[] {
  return SETTLED.map((group) => ({
    ...group,
    entries: entries.filter(({ status }) => status === group.status),
  })).filter((group) => group.entries.length > 0)
}

/** In the place of the findings while there are none: nobody looked yet, or all is well. */
export function noFindingsWords({ basis, facts }: Pick<ReviewThread, 'basis' | 'facts'>): string {
  if (!basis && facts.settled) return NOTHING_READ_BY_THEN
  if (!basis) return NOTHING_READ[facts.standing] ?? NOTHING_KNOWN
  return isPartialReview(basis.summary) ? NOTHING_OPEN_IN_PART : NOTHING_OPEN
}
