import { useTabName } from '../../console-topbar'
import { useReviewThread } from '../shared/review-thread'
import type { ReviewPageProps } from './lib'
import { ReviewUnavailable } from './review-unavailable'
import { ReviewView } from './review-view'

/** One pull request, opened on any of its reviews. */
export function ReviewPage({ reviewId }: ReviewPageProps) {
  const { status, thread, isOutOfDate, retry } = useReviewThread(reviewId)
  useTabName(thread?.title)

  if (!thread || status !== 'ready') {
    return <ReviewUnavailable status={status === 'ready' ? 'loading' : status} onRetry={retry} />
  }
  // Another of its reviews is the same page; another pull request starts one of its own.
  const pull = `${thread.slug}#${thread.target.prNumber}`
  return <ReviewView key={pull} thread={thread} isOutOfDate={isOutOfDate} onRetry={retry} />
}
