/** The page folds to one column by its own width, not the viewport's. */
export const TRACE_COLUMNS = 'grid gap-x-8 gap-y-8 @5xl/trace:grid-cols-[minmax(0,1fr)_340px]'
/** The worker answers with this many at most, the first ones. */
export const MAX_SPANS = 10_000
/** Log lines and error events are stamped by other clocks, and an exporter may batch them. */
export const RELATED_SLACK_MS = 15 * 60_000
