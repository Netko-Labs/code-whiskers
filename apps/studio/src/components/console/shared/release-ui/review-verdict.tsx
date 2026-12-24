import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { ROW_CONTROL } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { type ReviewVerdictProps, verdictRing } from './lib'

/** What Whiskers said of the pull request, and the way to where it said so. */
export function ReviewVerdict({ review }: ReviewVerdictProps) {
  const { label, ...ring } = verdictRing(review)

  return (
    <Link
      to="/console/reviews/$reviewId"
      params={{ reviewId: review.id }}
      className={cn(ROW_CONTROL, QUIET_LINK, 'whitespace-nowrap')}
    >
      <StateRing {...ring} size="sm" className="mr-1 inline align-[-0.125em]" />
      {label.toLowerCase()}
    </Link>
  )
}
