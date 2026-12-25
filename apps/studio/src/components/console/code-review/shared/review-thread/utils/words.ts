import { countOf } from '@/components/shared/stats'
import type { WhiskersReview } from '@/integrations/whiskers'
import { shortSha } from '@/shared/github-url'
import { isOver, type RoundLine } from '../../review-model'
import type { ReviewThread } from '../types'

/** The findings on screen are those the pull request stands with, not those of an older push. */
export const isCurrent = ({ basis, facts }: Pick<ReviewThread, 'basis' | 'facts'>): boolean =>
  basis !== null && basis.id === facts.settled?.id

/** "round 2", or the commit of a review that was none. */
export function roundName(rounds: RoundLine[], review: WhiskersReview): string {
  const round = rounds.find((line) => line.review.id === review.id)?.round
  return round ? `round ${round}` : `\`${shortSha(review.headSha)}\``
}

/** Whose findings these are, while a newer push was read by nobody, or not to its end. */
export function basisNote({
  selected,
  basis,
  facts,
  rounds,
}: Pick<ReviewThread, 'selected' | 'basis' | 'facts' | 'rounds'>): string | null {
  if (!basis) return null
  const isPushedSince = isCurrent({ basis, facts }) && !!facts.head && facts.head !== basis.headSha
  if (basis.id === selected.id && !isPushedSince) return null
  const sha = `\`${shortSha(basis.headSha)}\``
  const name = roundName(rounds, basis)
  return `As of ${name === sha ? sha : `${name}, ${sha}`}, the last review that finished.`
}

/** What holds the merge is work only as long as it is this push that can merge. */
export function blockersTitle(thread: Pick<ReviewThread, 'basis' | 'facts'>): string {
  if (!isCurrent(thread)) return 'Open after this push'
  return isOver(thread.facts) ? 'Left open' : 'To fix'
}

/** Beside "Suggestions": that none of them is in the way, as long as there is a way. */
export function suggestionWords(
  count: number,
  thread: Pick<ReviewThread, 'basis' | 'facts'>,
): string {
  if (isOver(thread.facts) || !isCurrent(thread)) return countOf(count, 'finding')
  return count === 1
    ? '1 finding, and it does not hold the merge'
    : `${count} findings, none of them holds the merge`
}
