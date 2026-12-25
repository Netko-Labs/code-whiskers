import type { TriageBucket, TriageFilter } from '../console-model'
import { isOutsideOrganization } from '../console-scope'
import type {
  ConsoleScopeSearch,
  ConsoleScopeSearchInput,
  TriageSearch,
  TriageSearchInput,
} from './types'

const BUCKETS: TriageBucket[] = ['inbox', 'assigned', 'snoozed']
const FILTERS: TriageFilter[] = ['errors', 'reviews', 'logs', 'alerts']

export function parseTriageBucket(value: string): TriageBucket | undefined {
  return BUCKETS.find((bucket) => bucket === value)
}

export function parseTriageSearch(search: TriageSearchInput): TriageSearch {
  return {
    sel: searchText(search.sel),
    filter: FILTERS.find((candidate) => candidate === search.filter),
    q: searchText(search.q),
    done: searchText(search.done) === '1' ? 1 : undefined,
  }
}

/** The router JSON-parses search values, so a project id like `1` arrives as a number. */
export function searchText(value: unknown): string | undefined {
  const raw = typeof value === 'number' && Number.isFinite(value) ? String(value) : value
  return typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 200) : undefined
}

/** Picking another organization leaves the repository behind: it would show nothing there. */
export function parseConsoleScope(search: ConsoleScopeSearchInput): ConsoleScopeSearch {
  const org = searchText(search.org)
  const scope = searchText(search.scope)
  const isElsewhere = !!org && !!scope && isOutsideOrganization(scope, org)
  return { org, scope: isElsewhere ? undefined : scope, saved: searchText(search.saved) }
}
