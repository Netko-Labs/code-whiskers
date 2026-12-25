export const FINGERPRINT_PREFIX = 'wf_'
export const FINGERPRINT_HEX_CHARS = 6
/** Rounds a coding agent gets before the loop hands the PR to a person. */
export const MAX_ROUNDS = 5
/** Findings stored before it quote any part of a line, later ones the whole line. */
export const WHOLE_LINES_SINCE = new Date('2026-12-25T00:00:00Z')
export const SEVERITY_RANK = { low: 0, medium: 1, high: 2, critical: 3 } as const
