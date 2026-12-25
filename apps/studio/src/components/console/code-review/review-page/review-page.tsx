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
  return <ReviewView thread={thread} isOutOfDate={isOutOfDate} onRetry={retry} />
}
