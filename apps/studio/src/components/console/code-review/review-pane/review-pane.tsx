import { LoadNote } from '@/components/shared/empty-state'
import { WayOn } from '@/components/shared/text-link'
import { LoopGauge, LoopSentence } from '../shared/loop-ui'
import { usePausedRepositories } from '../shared/paused-repositories'
import { useReviewThread } from '../shared/review-thread'
import type { ReviewPaneProps } from './lib'
import { PaneFindings } from './pane-findings'
import { PaneUnavailable } from './pane-unavailable'

/** The page of a pull request in short, for a pane beside a list: where it stands, what is open. */
export function ReviewPane({ reviewId }: ReviewPaneProps) {
  const { status, thread, isOutOfDate, retry } = useReviewThread(reviewId, true)
  const paused = usePausedRepositories()
  if (!thread) return <PaneUnavailable status={status} onRetry={retry} />
  const { facts, slug, latest } = thread

  return (
    <div className="@container flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <LoopGauge facts={facts} size={56} />
        <div className="flex min-w-0 flex-col items-start gap-1 text-ui">
          <p className="m-0 max-w-[72ch] text-pretty">
            <LoopSentence facts={facts} isPaused={paused.has(slug.toLowerCase())} />
          </p>
          <WayOn to="/console/reviews/$reviewId" params={{ reviewId: latest.id }}>
            Open the pull request
          </WayOn>
        </div>
      </div>
      {isOutOfDate && (
        <LoadNote onRetry={retry}>
          This is how it stood a while ago: the last refresh did not go through.
        </LoadNote>
      )}
      <PaneFindings thread={thread} />
    </div>
  )
}
