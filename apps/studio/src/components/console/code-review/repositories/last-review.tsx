import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { ROW_CONTROL } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { formatAge, formatDateTime } from '@/shared/format-date'
import { roundRing } from '../../shared/ring-state'
import { isUnderWay } from '../shared/review-model'
import type { LastReviewProps } from './lib'

/** Nothing while the worker did not say: a blank is no claim that nobody ever looked. */
export function LastReview({ lastReview, isPending }: LastReviewProps) {
  if (lastReview === undefined) return isPending ? <Skeleton className="h-3 w-20" /> : null
  if (!lastReview) return <span className="text-2xs text-muted-foreground">Never</span>
  const at = lastReview.completedAt ?? lastReview.createdAt

  return (
    <Link
      to="/console/reviews/$reviewId"
      params={{ reviewId: lastReview.id }}
      title={lastReview.title ?? undefined}
      className={cn(QUIET_LINK, ROW_CONTROL, 'inline-flex items-center gap-1.5 text-2xs')}
    >
      <StateRing {...roundRing(lastReview, !isUnderWay(lastReview))} size="sm" />
      <span className="font-mono">#{lastReview.prNumber}</span>
      <time dateTime={at.toISOString()} title={formatDateTime(at)} className="font-mono">
        {formatAge(at)}
      </time>
    </Link>
  )
}
