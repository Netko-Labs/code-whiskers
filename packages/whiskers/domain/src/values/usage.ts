/** Requests turned away for want of a budget: unread, so nobody knows what was in them. */
export const REFUSED_KINDS = { errors: 'refused_errors', telemetry: 'refused_telemetry' } as const
export const USAGE_KINDS = [
  'event',
  'log',
  'span',
  'review',
  REFUSED_KINDS.errors,
  REFUSED_KINDS.telemetry,
] as const
export const DEFAULT_USAGE_DAYS = 30
export const MAX_USAGE_DAYS = 366
