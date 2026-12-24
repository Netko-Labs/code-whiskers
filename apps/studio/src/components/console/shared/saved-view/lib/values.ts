import type { SavedQuerySection } from '@/integrations/studio-api'

export const VIEW_SECTION_LABEL: Record<SavedQuerySection, string> = {
  issues: 'Issues',
  'live-logs': 'Logs',
  traces: 'Traces',
}

export const STATUS_WORDS: Record<string, string> = {
  unresolved: 'unresolved',
  resolved: 'resolved',
  archived: 'archived',
  all: 'any status',
}

export const SORT_WORDS: Record<string, string> = {
  first_seen: 'newest first',
  events: 'most events first',
  users: 'most users first',
  slowest: 'slowest first',
}

/** What each page reads when its address names no range. */
export const RANGE_FALLBACK = { 'live-logs': '1h', traces: '24h' } as const
