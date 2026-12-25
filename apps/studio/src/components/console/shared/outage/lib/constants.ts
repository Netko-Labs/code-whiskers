/** Soon at first, for a restart; a long outage is not worth a question every few seconds. */
export const ASK_AGAIN_MS = 5_000
export const ASK_AGAIN_MAX_MS = 30_000

/**
 * A read that fails while everything is said to be well has a trouble of its own. It is read again
 * after these waits, for a worker that was just being replaced, and then left to "Try again".
 */
export const CHANCES_MS = [0, 30_000] as const

/** A blip passes unsaid. */
export const NOTE_GRACE_MS = 2_000
