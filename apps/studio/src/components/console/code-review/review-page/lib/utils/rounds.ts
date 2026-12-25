import { countOf } from '@/components/shared/stats'
import type { WhiskersReview } from '@/integrations/whiskers'
import { formatCost } from '@/shared/format-cost'
import { shortSha } from '@/shared/github-url'
import {
  isPartialReview,
  type RoundLine,
  readingTime,
  unreadFilesOf,
} from '../../../shared/review-model'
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

function whatWasRead(review: WhiskersReview): string {
  const isInPart = isPartialReview(review.summary) || unreadFilesOf(review).length > 0
  if (review.diffScope === 'delta') return `${isInPart ? 'part of ' : ''}what the push changed`
  return isInPart ? 'part of the change' : 'the whole change'
}

/** What the run took, in one sentence; cost and turns only where the provider said them. */
export function runSentence(review: WhiskersReview): string | null {
  const { model, turns, costUsd } = review
  if (!model) return null
  const time = readingTime(review)
  const effort = [time, turns ? countOf(turns, 'turn') : null].filter(Boolean).join(' and ')
  const cost = typeof costUsd === 'number' ? `, for ${formatCost(costUsd)}` : ''
  return `\`${model}\` read ${whatWasRead(review)}${effort && ` in ${effort}`}${cost}.`
}
