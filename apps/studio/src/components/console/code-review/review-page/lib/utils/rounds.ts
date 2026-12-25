import { countOf } from '@/components/shared/stats'
import type { WhiskersReview } from '@/integrations/whiskers'
import { formatCost } from '@/shared/format-cost'
import { shortSha } from '@/shared/github-url'
import { type RoundLine, readingTime, unreadFilesOf } from '../../../shared/review-model'
import type { ReviewThread } from '../../../shared/review-thread'
import type { OlderReviewNotice } from '../types'

/** A commit can have several reviews: one that was run again, or one that lost its worker. */
export function olderReviewNotice(
  selected: WhiskersReview,
  latest: WhiskersReview,
): OlderReviewNotice | null {
  if (selected.id === latest.id) return null
  if (selected.headSha === latest.headSha) {
    const unread = selected.status === 'failed' ? ' that failed.' : ' that never finished.'
    return { reading: 'An earlier review of', unread, newest: 'Newest review', newestSha: null }
  }
  return {
    reading: 'An older push,',
    unread: ', which was not reviewed.',
    newest: 'Newest push',
    newestSha: shortSha(latest.headSha),
  }
}

/** "round 2", or the commit of a review that was none. */
export function roundName(rounds: RoundLine[], review: WhiskersReview): string {
  const round = rounds.find((line) => line.review.id === review.id)?.round
  return round ? `round ${round}` : `\`${shortSha(review.headSha)}\``
}

/** Whose findings these are, when the push on screen was not read to its end. */
export function basisNote({
  selected,
  basis,
  rounds,
}: Pick<ReviewThread, 'selected' | 'basis' | 'rounds'>): string | null {
  if (!basis || basis.id === selected.id) return null
  const sha = `\`${shortSha(basis.headSha)}\``
  const name = roundName(rounds, basis)
  return `As of ${name === sha ? sha : `${name}, ${sha}`}, the last push that was read.`
}

/** What one review did, and what it left unread: "2 fixed, 1 raised, 3 files not read". */
export function roundFacts({ review, fixed, withdrawn, raised }: RoundLine): string {
  const unread = unreadFilesOf(review).length
  return [
    fixed > 0 && `${fixed} fixed`,
    withdrawn > 0 && `${withdrawn} withdrawn`,
    raised > 0 && `${raised} raised`,
    unread > 0 && `${countOf(unread, 'file')} not read`,
  ]
    .filter(Boolean)
    .join(', ')
}

/** What the run took, in one sentence; cost and turns only where the provider said them. */
export function runSentence(review: WhiskersReview): string | null {
  const { model, turns, costUsd, diffScope } = review
  if (!model) return null
  const time = readingTime(review)
  const what = diffScope === 'delta' ? 'what the push changed' : 'the whole change'
  const effort = [time, turns ? countOf(turns, 'turn') : null].filter(Boolean).join(' and ')
  const cost = typeof costUsd === 'number' ? `, for ${formatCost(costUsd)}` : ''
  return `\`${model}\` read ${what}${effort && ` in ${effort}`}${cost}.`
}
