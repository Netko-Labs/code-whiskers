import type { SourceSignal } from './types'

export const NOBODY_REPORTED: Record<SourceSignal, string> = {
  logs: 'No service logged in this window',
  spans: 'No service sent spans in this window',
}
export const SOURCES_FAILED = 'The list did not load'
/** The worker answers with this many at most. */
export const MAX_SOURCES = 200
export const ONLY_BUSIEST = `Only the ${MAX_SOURCES} busiest services`
