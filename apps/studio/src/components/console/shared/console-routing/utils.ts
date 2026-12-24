import type { TriageBucket, TriageFilter } from '../console-model'
import type {
  ConsoleScopeSearch,
  ConsoleScopeSearchInput,
  TriageSearch,
  TriageSearchInput,
} from './types'

const BUCKETS: TriageBucket[] = ['inbox', 'assigned', 'snoozed']
const FILTERS: TriageFilter[] = ['all', 'errors', 'reviews', 'logs', 'alerts']

export function parseTriageBucket(value: string): TriageBucket {
  return BUCKETS.find((bucket) => bucket === value) ?? 'inbox'
}

export function parseTriageSearch(search: TriageSearchInput): TriageSearch {
  return {
    sel: searchText(search.sel),
    filter: FILTERS.find((candidate) => candidate === search.filter) ?? 'all',
  }
}

/** The router JSON-parses search values, so a project id like `1` arrives as a number. */
export function searchText(value: unknown): string | undefined {
  const raw = typeof value === 'number' && Number.isFinite(value) ? String(value) : value
  return typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 200) : undefined
}

export function parseConsoleScope(search: ConsoleScopeSearchInput): ConsoleScopeSearch {
  return { scope: searchText(search.scope), saved: searchText(search.saved) }
}
