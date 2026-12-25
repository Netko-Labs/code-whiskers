import { MINUTE_MS } from '@/shared/format-date'

/** The worker answers with the first ones up to this many, then with what failed after them. */
export const MAX_SPANS = 10_000
/** Log lines and error events are stamped by other clocks, and an exporter may batch them. */
export const RELATED_SLACK_MS = 15 * MINUTE_MS
