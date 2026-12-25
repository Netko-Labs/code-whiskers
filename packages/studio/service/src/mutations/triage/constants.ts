export const MIRROR_SWEEP_BATCH = 500
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Whiskers can take a resolve and see it regress before studio's clock has stamped the decision. */
export const DECISION_LAG_MS = 10_000
