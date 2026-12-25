import type { SavedQuery } from '@/integrations/studio-api'
import { parseSavedParams } from '../../../issues'
import { searchText } from '../../../shared/console-routing'
import { type ConsoleScope, isInScope } from '../../../shared/console-scope'
import { describeView, paramsOf } from '../../../shared/saved-view'
import { parseLogSearch } from '../../logs-explorer'
import { parseTraceSearch } from '../../traces'
import type { SavedDestination, SavedPlace, SavedQueryGroup } from './types'

/**
 * An explicit `scope: undefined` clears the reader's scope; leaving the key out would keep it. The
 * organization goes with it, also for a view from before it was kept: another one drops the scope.
 */
function placeOf({ id, params }: SavedQuery): SavedPlace {
  if (!('scope' in params || 'org' in params)) return { saved: id }
  return { saved: id, scope: searchText(params.scope), org: searchText(params.org) }
}

/** Where a saved view opens, with every filter, the range and the scope it was saved with. */
export function destinationOf(saved: SavedQuery): SavedDestination {
  const source = paramsOf(saved)
  const place = placeOf(saved)
  if (saved.section === 'live-logs') {
    return { section: 'live-logs', search: { ...parseLogSearch(source), ...place } }
  }
  if (saved.section === 'traces') {
    return { section: 'traces', search: { ...parseTraceSearch(source), ...place } }
  }
  const { kind, search } = parseSavedParams(source)
  return { section: 'issues', kind, search: { ...search, ...place } }
}

/** What the view filters, in words, as its page reads it now. */
export function wordsFor(saved: SavedQuery, projectName: (id: string) => string): string {
  const destination = destinationOf(saved)
  const isRegressed = destination.section === 'issues' && destination.kind === 'regressions'
  const params = { ...destination.search, regressed: isRegressed }
  return describeView(destination.section, params, projectName)
}

/** A view kept to oneself goes along everywhere; a shared one is its organization's. */
export const viewsIn = (scope: ConsoleScope, views: SavedQuery[]): SavedQuery[] =>
  views.filter(
    ({ isShared, organization }) =>
      !isShared || !organization || isInScope(scope, { organization }),
  )

/** The reader's own first; a group with nothing in it is left out. */
export function groupsOf(views: SavedQuery[]): SavedQueryGroup[] {
  const groups: SavedQueryGroup[] = [
    { key: 'mine', label: 'Yours', views: views.filter((view) => view.isMine) },
    { key: 'team', label: 'Shared with you', views: views.filter((view) => !view.isMine) },
  ]
  return groups.filter((group) => group.views.length > 0)
}

/** Every word typed has to be in the name, the owner or what the view filters. */
export function matchesQuery(saved: SavedQuery, words: string, query: string): boolean {
  const haystack = `${saved.name} ${saved.ownerName ?? ''} ${words}`.toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word))
}
