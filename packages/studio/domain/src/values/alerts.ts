/** Issue events fire once per issue (new) or per reopening (regressed); they may be combined. */
export const ALERT_ISSUE_EVENT_TRIGGERS = ['new_issue', 'issue_regressed'] as const
export const ALERT_RATE_TRIGGERS = ['issue_frequency', 'error_rate'] as const
export const ALERT_REVIEW_TRIGGERS = [
  'review_failed',
  'blocking_review',
  'needs_human',
  'mergeable',
] as const
export const ALERT_TRIGGERS = [
  ...ALERT_ISSUE_EVENT_TRIGGERS,
  ...ALERT_RATE_TRIGGERS,
  ...ALERT_REVIEW_TRIGGERS,
] as const

/** `waiting` has nobody to tell yet: the first destination on its installation arms it. */
export const ALERT_RULE_STATES = ['armed', 'firing', 'muted', 'waiting'] as const
/** The states in which a rule is checked, and tells. */
export const LIVE_RULE_STATES = ['armed', 'firing'] as const
export const ALERT_LEVELS = ['debug', 'info', 'warning', 'error', 'fatal'] as const
export const ALERT_ACTION_INTERVALS = [5, 30, 60, 180, 1440] as const
export const DEFAULT_ACTION_INTERVAL = 30
export const DEFAULT_RULE_ENVIRONMENT = 'production'

export const ALERT_SUBJECT_KINDS = ['issue', 'review', 'project'] as const
export const ALERT_FIRING_STATUSES = ['delivered', 'partial', 'failed', 'undelivered'] as const

export const ALERT_TITLE_MAX = 200
export const ALERT_TEXT_MAX = 2_000

export const MAX_RULE_PROJECTS = 20
export const MAX_RULE_DESTINATIONS = 20
export const FIRING_RETENTION_DAYS = 90
/** Characters an address may spend on the ids of a repository's projects. */
export const PROJECT_IDS_MAX = 8_000
