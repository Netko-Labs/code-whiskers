import { useNavigate } from '@tanstack/react-router'
import { useConsoleScope } from '../../../../shared/console-scope'
import type { MemorySearch, MemoryState, MemoryUpdate, MemoryView } from '../types'
import { appliesIn, kindsOf, newDraft } from '../utils'

/** Tab and filters live in the address, so a filtered list can be shared and survives a reload. */
export function useMemoryView(search: MemorySearch, state: MemoryState): MemoryView {
  const scope = useConsoleScope()
  const navigate = useNavigate({ from: '/console/memory' })
  const update: MemoryUpdate = (patch) =>
    void navigate({ search: (previous) => ({ ...previous, ...patch }), replace: true })
  const filter = { scope, kinds: kindsOf(search.kind), query: search.q ?? '' }
  const inScope = state.notes.filter((note) => appliesIn(scope, note))

  return {
    search,
    update,
    filter,
    tab: search.tab ?? 'active',
    inScope: {
      active: inScope.filter((note) => note.status === 'active'),
      retired: inScope.filter((note) => note.status === 'retired'),
    },
    isKnown: !state.isLoading && !state.isError,
    canWrite: state.organizations.some(({ login }) =>
      appliesIn(scope, { organization: login, repository: null }),
    ),
    isFiltered: filter.kinds.length > 0 || filter.query !== '',
    clear: () => update({ kind: undefined, q: undefined }),
    blank: (seed) => newDraft(state, scope, seed),
  }
}
