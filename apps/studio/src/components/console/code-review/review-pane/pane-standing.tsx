import { LoopGauge, LoopSentence } from '../shared/loop-ui'
import {
  isStepOffered,
  NextSteps,
  RerunAnswer,
  reviewSteps,
  stepsBeside,
  useRerun,
} from '../shared/next-steps'
import { usePausedRepositories } from '../shared/paused-repositories'
import type { ReviewThreadProps } from '../shared/review-thread'

/** Where it stands and who moves next, with the button for what the sentence asks for. */
export function PaneStanding({ thread }: ReviewThreadProps) {
  const { facts, slug } = thread
  const isPaused = usePausedRepositories().has(slug.toLowerCase())
  const rerun = useRerun(thread)
  const steps = stepsBeside(reviewSteps(facts, isPaused))

  return (
    <div className="flex items-center gap-4">
      <LoopGauge facts={facts} size={56} isMeasureOnly />
      <div className="flex min-w-0 max-w-[72ch] flex-col gap-3 text-pretty text-ui">
        <p className="m-0">
          <LoopSentence facts={facts} isPaused={isPaused} />
        </p>
        {isStepOffered(steps) && (
          <span className="flex flex-wrap gap-2">
            <NextSteps thread={thread} steps={steps} rerun={rerun} />
          </span>
        )}
        <RerunAnswer note={rerun.note} />
      </div>
    </div>
  )
}
