import { LoadNote } from '@/components/shared/empty-state'
import { useReviewThread } from '../shared/review-thread'
import { isLeftToRead, UnreadFiles } from '../shared/unread-files'
import type { ReviewPaneProps } from './lib'
import { PaneFindings } from './pane-findings'
import { PaneStanding } from './pane-standing'
import { PaneUnavailable } from './pane-unavailable'

/**
 * The page of a pull request in short, for a pane beside a list: where it stands, what nobody read,
 * what is open. The head of the pane has its ring and the way to the page.
 */
export function ReviewPane({ reviewId }: ReviewPaneProps) {
  const { status, thread, isOutOfDate, retry } = useReviewThread(reviewId, true)
  if (!thread) return <PaneUnavailable status={status} onRetry={retry} />
  const isUnreadFirst = isLeftToRead(thread.facts)

  return (
    <div className="@container flex flex-col gap-6">
      <PaneStanding thread={thread} />
      {isOutOfDate && (
        <LoadNote onRetry={retry}>
          This is how it stood a while ago: the last refresh did not go through.
        </LoadNote>
      )}
      {isUnreadFirst && <UnreadFiles thread={thread} />}
      <PaneFindings thread={thread} />
      {!isUnreadFirst && <UnreadFiles thread={thread} />}
    </div>
  )
}
