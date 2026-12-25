import type { RealtimeTopic } from '@code-whiskers/studio-domain'

/**
 * The worker leaves dismissed findings out of the numbers it gives for a review, and announces that
 * itself only when GitHub is told something new: not for a pull request that is closed.
 */
export const FINDING_DECISION_TOPICS: RealtimeTopic[] = ['reviews', 'triage']
