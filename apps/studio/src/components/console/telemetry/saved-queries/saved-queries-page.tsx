import { DataListSkeleton } from '@/components/shared/data-list'
import { ErrorState, NoMatches } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { formatInteger } from '@/components/shared/stats'
import { Toolbar, ToolbarSearch, ToolbarSpacer } from '@/components/shared/toolbar'
import { TopbarMeta } from '../../console-topbar'
import { useRetryFailed } from '../../shared/failed-reads'
import { useListSearch } from '../../shared/list-search'
import { groupsOf, matchesQuery, useSavedQueries } from './lib'
import { SavedQueriesEmpty } from './saved-queries-empty'
import { SavedQueryList } from './saved-query-list'

export function SavedQueriesPage() {
  const { data, isPending, wordsOf } = useSavedQueries()
  const retry = useRetryFailed()
  const [query, setQuery] = useListSearch()
  const found = (data ?? []).filter((saved) => matchesQuery(saved, wordsOf(saved), query.trim()))

  if (data?.length === 0) return <SavedQueriesEmpty />

  return (
    <Page>
      {data && <TopbarMeta>{formatInteger(data.length)}</TopbarMeta>}
      <Toolbar>
        <ToolbarSpacer />
        <ToolbarSearch
          value={query}
          onValueChange={setQuery}
          placeholder="Name, owner or filter…"
        />
      </Toolbar>
      {isPending ? (
        <DataListSkeleton rows={6} hasLead={false} />
      ) : !data ? (
        <ErrorState title="Saved queries did not load" onRetry={retry} />
      ) : found.length === 0 ? (
        <NoMatches noun="query" query={query} onClear={() => setQuery('')} />
      ) : (
        <SavedQueryList groups={groupsOf(found)} wordsOf={wordsOf} />
      )}
    </Page>
  )
}
