import { HOUR_MS, MINUTE_MS } from '../../shared/time'

/** A running review or a silent GitHub is asked again, less and less often, and then left alone. */
export const RETRY_DELAY_MS = 20_000
export const MAX_RETRY_DELAY_MS = 2 * MINUTE_MS
/** Longer than GitHub or studio stay away: a decision is made once, and nobody repeats it. */
export const RETRY_FOR_MS = 12 * HOUR_MS
/** One decision in the console can concern several pull requests; they take turns. */
export const DECISION_CONCURRENCY = 3
