import type { AlertRule } from '@/integrations/alerts-api'
import type { WhiskersReview } from '@/integrations/whiskers'
import { NEXT_STEPS_SHOWN } from './constants'
import type { SetupProgress, SetupStep } from './types'

export function setupProgressOf(steps: SetupStep[]): SetupProgress {
  return {
    done: steps.filter((step) => step.isDone).length,
    total: steps.length,
    next: steps.filter((step) => step.isKnown && !step.isDone).slice(0, NEXT_STEPS_SHOWN),
    isKnown: steps.every((step) => step.isKnown),
  }
}

/** The newest review when it failed; `reviews` come newest first. One that was replaced says nothing. */
export function failedReviewOf<T extends Pick<WhiskersReview, 'status'>>(
  reviews: T[] | undefined,
): T | undefined {
  const newest = reviews?.find(({ status }) => status !== 'superseded')
  return newest?.status === 'failed' ? newest : undefined
}

/** Would really reach someone: a muted rule does not count, nor does one with nobody to tell. */
export function isAlerting(rule: Pick<AlertRule, 'state' | 'destinationCount'>): boolean {
  return (rule.state === 'armed' || rule.state === 'firing') && rule.destinationCount !== 0
}
