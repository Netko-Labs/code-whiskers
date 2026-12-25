import { LoadNote } from '@/components/shared/empty-state'
import { PAGE_COLUMNS, Page } from '@/components/shared/page'
import { usePausedRepositories } from '../shared/paused-repositories'
import { isCurrent, useFindingToggle } from '../shared/review-thread'
import { isLeftToRead, UnreadFiles } from '../shared/unread-files'
import type { ReviewViewProps } from './lib'
import { MergeBrief } from './merge-brief'
import { OlderReviewNote } from './older-review-note'
import { NoFindings, SettledFindings, Suggestions, ToFix } from './review-findings'
import { ReviewHeader } from './review-header'
import { ReviewRail } from './review-rail'

/**
 * The page answers for the pull request, not for one push of it: what it waits for comes first on
 * the left, and how it got here stands beside that.
 */
export function ReviewView({ thread, isOutOfDate, onRetry }: ReviewViewProps) {
  const { facts, slug } = thread
  const isPaused = usePausedRepositories().has(slug.toLowerCase())
  const onToggle = useFindingToggle(slug)
  const isReady = isCurrent(thread) && facts.standing === 'mergeable'
  const isUnreadFirst = isLeftToRead(thread)

  return (
    <Page className="@container">
      {isOutOfDate && (
        <LoadNote isStrip onRetry={onRetry}>
          This is how it stood a while ago: the last refresh did not go through.
        </LoadNote>
      )}
      <ReviewHeader thread={thread} isPaused={isPaused} />
      <OlderReviewNote thread={thread} />
      <div className={PAGE_COLUMNS}>
        <div className="flex min-w-0 flex-col gap-8">
          {isUnreadFirst && <UnreadFiles thread={thread} />}
          {isReady ? (
            <MergeBrief thread={thread} onToggle={onToggle} />
          ) : (
            <NoFindings thread={thread} />
          )}
          <ToFix key={thread.basis?.id} thread={thread} onToggle={onToggle} />
          <Suggestions thread={thread} onToggle={onToggle} />
          <SettledFindings thread={thread} onToggle={onToggle} />
        </div>
        <ReviewRail thread={thread} isUnreadTold={isUnreadFirst} isBriefShown={isReady} />
      </div>
    </Page>
  )
}
