import { useNavigate } from '@tanstack/react-router'
import { PageHeader } from '@/components/shared/page'
import { LoopGauge, LoopSentence } from '../../shared/loop-ui'
import { RerunAnswer, reviewSteps, useRerun } from '../../shared/next-steps'
import type { ReviewHeaderProps } from '../lib'
import { ReviewActions } from './review-actions'
import { ReviewMeta } from './review-meta'

/** Where the pull request stands now and who moves next, whichever push the page was opened on. */
export function ReviewHeader({ thread, isPaused }: ReviewHeaderProps) {
  const { facts, title } = thread
  const navigate = useNavigate()
  const rerun = useRerun(thread, (reviewId) => {
    void navigate({ to: '/console/reviews/$reviewId', params: { reviewId }, replace: true })
  })

  return (
    <PageHeader
      lead={<LoopGauge facts={facts} />}
      title={title}
      description={
        <span className="flex flex-col gap-1">
          <LoopSentence facts={facts} isPaused={isPaused} />
          <RerunAnswer note={rerun.note} />
        </span>
      }
      meta={<ReviewMeta thread={thread} />}
      actions={<ReviewActions thread={thread} steps={reviewSteps(facts, isPaused)} rerun={rerun} />}
      className="[&>div]:pb-6"
    />
  )
}
