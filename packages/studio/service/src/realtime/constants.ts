import type { RealtimeTopic } from '@code-whiskers/studio-domain'

/**
 * The worker leaves dismissed findings out of the numbers it gives for a review, and announces that
 * itself only when GitHub is told something new: not for a pull request that is closed.
 */
export const FINDING_DECISION_TOPICS: RealtimeTopic[] = ['reviews', 'triage']

/** An issue goes with what was decided and said about it, and with its alerts. */
export const ISSUE_DELETION_TOPICS: RealtimeTopic[] = ['issues', 'triage', 'alerts']

/**
 * What studio keeps is read by account and repository, so one more, one less or one under a new name
 * changes what every list of it answers. A sync moves what was decided, learned and set up along.
 */
export const SYNC_TOPICS: RealtimeTopic[] = ['repositories', 'triage', 'memory', 'alerts']

/** The longest a socket outlives a session or a way in whose end nobody announced. */
export const SOCKET_RECHECK_MS = 5 * 60_000
