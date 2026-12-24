export const DELIVERY_SWEEP_INTERVAL_MS = 60_000
/** Longer than every attempt and pause of one run, so another process's run is never doubled. */
export const RESUME_AFTER_MS = 4 * 60_000
/** What a shutdown gives requests already on their way; the rest resumes in the next process. */
export const DELIVERY_DRAIN_MS = 3_000

/** Between tries at reading whiskers' projects for an installation just seen. */
export const PROJECT_READ_DELAYS_MS = [5_000, 30_000]
