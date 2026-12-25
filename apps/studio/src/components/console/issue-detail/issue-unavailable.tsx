import { ErrorState, NotFound } from '@/components/shared/empty-state'
import { IssueDetailSkeleton } from './issue-detail-skeleton'
import type { IssueUnavailableProps } from './lib'

/** No issue to show, and why: it is on its way, it is gone, or nobody answered for it. */
export function IssueUnavailable({ state, isPage }: IssueUnavailableProps) {
  const { status, retry } = state

  if (status === 'missing') {
    return (
      <NotFound
        noun="Issue"
        isPageTitle={isPage}
        description="It was deleted, it is in a project you cannot see, or the link to it is incomplete."
        back={isPage ? { to: '/console/issues', label: 'All issues' } : undefined}
      />
    )
  }
  if (status === 'failed') {
    return <ErrorState isPageTitle={isPage} title="The issue did not load" onRetry={retry} />
  }
  return (
    <>
      {isPage && <h1 className="sr-only">Issue</h1>}
      {status === 'pending' && <IssueDetailSkeleton />}
    </>
  )
}
