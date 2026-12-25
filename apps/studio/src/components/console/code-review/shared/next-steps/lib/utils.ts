import type {
  RerunAnswer,
  WhiskersPullRequestReviews,
  WhiskersReview,
} from '@/integrations/whiskers'
import { remedyOf } from '../../../../shared/setup-checklist'
import { isOver, type LoopFacts } from '../../review-model'
import type { RerunNote, ReviewSteps } from './types'

/** The one step somebody should take is the filled button; there is at most one. */
export function reviewSteps(facts: LoopFacts, isPaused: boolean): ReviewSteps {
  const { standing, isDraft, settled, review } = facts
  const isDone = isOver(facts)
  const isUnderWay = standing === 'queued' || standing === 'reading'
  const isReady = standing === 'mergeable' && !isDraft
  const wasRead = settled !== null || review?.status === 'failed'
  return {
    rerun:
      isDone || isUnderWay || isPaused
        ? null
        : {
            label: wasRead ? 'Run again' : 'Run review',
            isPrimary: standing === 'failed' || standing === 'unread',
          },
    github: {
      label: isReady ? 'Merge on GitHub' : 'Open on GitHub',
      isPrimary: isReady || standing === 'needs_human',
    },
    isResumeOffered: isPaused && !isDone && !isReady,
    remedy: standing === 'failed' ? remedyOf(review?.summary) : null,
  }
}

/**
 * The steps the sentence asks for, in a pane that sums the page up. Its filled button is the
 * decision about the item, so none of these is one.
 */
export function stepsBeside({ rerun, ...steps }: ReviewSteps): ReviewSteps {
  return { ...steps, rerun: rerun?.isPrimary ? { ...rerun, isPrimary: false } : null }
}

export const isStepOffered = ({ rerun, isResumeOffered, remedy }: ReviewSteps): boolean =>
  rerun !== null || isResumeOffered || remedy !== null

/** What came of "Run again", in the worker's words; one a version older sends none. */
export function rerunNote({ state, message }: RerunAnswer): Omit<RerunNote, 'about'> {
  const isRefused = state !== 'started'
  return {
    text: message ?? (isRefused ? 'Not started.' : 'Whiskers reads it again.'),
    isRefused,
  }
}

/** The review that came after `latest`, once the pull request was read again. */
export function reviewSince(
  latest: WhiskersReview,
  data: Pick<WhiskersPullRequestReviews, 'pushes'> | undefined,
): string | null {
  const newest = data?.pushes[0]
  return newest && newest.id !== latest.id ? newest.id : null
}
