import { MINUTE_MS } from '../../shared/time'

/**
 * How long one worker has the look at a verdict to itself. A verdict said again is looked at once
 * more after that: GitHub's lists can be a moment behind.
 */
export const STACK_LOOK_MS = 5 * MINUTE_MS
