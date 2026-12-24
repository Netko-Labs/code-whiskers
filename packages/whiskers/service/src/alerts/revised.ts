import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { fireRule, readRules } from './report'
import { revisedPullRequest } from './reviews'
import type { AlertTrigger, LoopTrigger } from './types'

const logger = createLogger('whiskers-alerts')

const isLoopTrigger = (trigger: AlertTrigger): trigger is LoopTrigger =>
  trigger === 'needs_human' || trigger === 'mergeable'

/**
 * For whoever moves the loop verdict of a review that had already finished, as an answer to its
 * last finding does. A pass reads reviews by when they finished and would never see it. Never throws.
 */
export async function alertOnRevisedReview(reviewId: string, now = new Date()): Promise<void> {
  try {
    for (const rule of await readRules()) {
      for (const trigger of rule.triggers.filter(isLoopTrigger)) {
        await fireRule(rule, await revisedPullRequest(rule, trigger, reviewId, now))
      }
    }
  } catch (error) {
    logger.warn({ reviewId, err: String(error) }, 'a revised verdict was not told')
    reportError(error, { tags: { task: 'alerts' } })
  }
}
