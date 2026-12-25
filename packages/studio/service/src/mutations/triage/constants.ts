export const MIRROR_SWEEP_BATCH = 500
/** How long a decision that whiskers keeps refusing rests at most before it is tried again. */
export const MIRROR_REST_MAX_MS = 60 * 60 * 1000
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Whiskers can take a resolve and see it regress before studio's clock has stamped the decision. */
export const DECISION_LAG_MS = 10_000
/** Longer than a decision, a comment or an alert takes that began before the issue went. */
export const DELETION_SETTLES_MS = 60_000
