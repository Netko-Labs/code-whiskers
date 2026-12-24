import { countOf, formatInteger } from '@/components/shared/stats'
import type { WhiskersInstance } from '@/integrations/whiskers'
import { formatCost } from '@/shared/format-cost'
import type { ReviewerWeek, ReviewFact, ReviewReport } from '../types'

export function formatSeconds(seconds: number): string {
  if (seconds < 90) return `${Math.round(seconds)}s`
  if (seconds < 5400) return `${Math.round(seconds / 60)}m`
  return `${(seconds / 3600).toFixed(1)}h`
}

function tokenFacts(week: ReviewerWeek): ReviewFact[] {
  const reviews = week.meteredReviews7d
  if (reviews === 0) return []
  const each = (tokens: number) => formatInteger(tokens / reviews)
  return [
    { value: each(week.inputTokens7d), label: 'tokens read' },
    { value: each(week.outputTokens7d), label: 'written' },
    ...(week.reasoningTokens7d > 0
      ? [{ value: each(week.reasoningTokens7d), label: 'spent thinking' }]
      : []),
  ]
}

/** Only as far as the providers named a price: a review without one is counted out, not free. */
function costOf({ costUsd7d, pricedReviews7d, meteredReviews7d }: ReviewerWeek) {
  if (costUsd7d == null || !pricedReviews7d) return null
  const unpriced = meteredReviews7d - pricedReviews7d
  const total = `The week cost ${formatCost(costUsd7d)}`
  return {
    each: { value: formatCost(costUsd7d / pricedReviews7d), label: 'paid' },
    total:
      unpriced > 0
        ? `${total}, not counting ${countOf(unpriced, 'review')} without a price`
        : total,
  }
}

/** What one review took this week, or null when none was measured. */
export function reviewReport({
  activity,
  reviewer,
}: Pick<WhiskersInstance, 'activity' | 'reviewer'>): ReviewReport | null {
  const { medianReviewSeconds, reviews7d, failed7d } = activity
  const turns = reviewer?.turnsPerReview7d
  const cost = reviewer && costOf(reviewer)
  const facts = [
    ...(medianReviewSeconds === null
      ? []
      : [{ value: formatSeconds(medianReviewSeconds), label: 'median time' }]),
    ...(reviewer ? tokenFacts(reviewer) : []),
    ...(turns == null ? [] : [{ value: formatInteger(turns), label: 'turns' }]),
    ...(cost ? [cost.each] : []),
  ]
  if (facts.length === 0) return null
  const failed = failed7d > 0 ? `, ${formatInteger(failed7d)} failed` : ''
  const basis = `From ${countOf(reviews7d, 'review')} in the last 7 days${failed}.`
  return { facts, basis: cost ? `${basis} ${cost.total}.` : basis }
}
