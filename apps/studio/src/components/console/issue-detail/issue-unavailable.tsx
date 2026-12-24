import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { IssueDetailSkeleton } from './issue-detail-skeleton'
import type { IssueUnavailableProps } from './lib'

/** No issue to show, and why: it is on its way, it is gone, or nobody answered for it. */
export function IssueUnavailable({ state, isPage }: IssueUnavailableProps) {
  const { status, retry } = state

  return (
    <>
      {isPage && <h1 className="sr-only">Issue</h1>}
      {status === 'missing' && (
        <EmptyState
          expression="confused"
          title="No such issue"
          description="Its project was deleted or is not one you can see, or the link to it is incomplete."
          action={
            isPage && (
              <Link to="/console/issues" className={buttonVariants({ size: 'sm' })}>
                All issues
              </Link>
            )
          }
        />
      )}
      {status === 'failed' && (
        <ErrorState
          title="The issue did not load"
          description="Whiskers did not answer for it. Nothing about the issue has changed."
          onRetry={retry}
        />
      )}
      {status === 'pending' && <IssueDetailSkeleton />}
    </>
  )
}
