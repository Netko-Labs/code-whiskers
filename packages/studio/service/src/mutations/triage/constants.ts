import type { RealtimeTopic } from '@code-whiskers/studio-domain'

/**
 * The worker leaves dismissed findings out of the numbers it gives for a review, and announces that
 * itself only when GitHub is told something new: not for a pull request that is closed.
 */
export const FINDING_DECISION_TOPICS: RealtimeTopic[] = ['reviews', 'triage']
export const MIRROR_SWEEP_BATCH = 500
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Whiskers can take a resolve and see it regress before studio's clock has stamped the decision. */
export const DECISION_LAG_MS = 10_000
