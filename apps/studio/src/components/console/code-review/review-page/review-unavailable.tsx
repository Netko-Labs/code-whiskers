import { ErrorState, NotFound } from '@/components/shared/empty-state'
import { MISSING_REVIEW, type ReviewUnavailableProps } from './lib'
import { ReviewSkeleton } from './review-skeleton'

/** No pull request to show, and why: it is on its way, nobody knows it, or nobody answered. */
export function ReviewUnavailable({ status, onRetry }: ReviewUnavailableProps) {
  if (status === 'missing') {
    return (
      <NotFound
        noun="Review"
        description={MISSING_REVIEW}
        back={{ to: '/console/pull-requests', label: 'All pull requests' }}
      />
    )
  }
  if (status === 'failed') {
    return <ErrorState isPageTitle title="The pull request did not load" onRetry={onRetry} />
  }
  return (
    <>
      <h1 className="sr-only">Pull request</h1>
      <ReviewSkeleton />
    </>
  )
}
