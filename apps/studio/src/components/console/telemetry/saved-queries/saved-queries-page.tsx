import { Button } from '@code-whiskers/ui/components/button'
import { useState } from 'react'
import { DataListSkeleton } from '@/components/shared/data-list'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { formatInteger } from '@/components/shared/stats'
import { Toolbar, ToolbarSearch, ToolbarSpacer } from '@/components/shared/toolbar'
import { TopbarMeta } from '../../console-topbar'
import { useRetryFailed } from '../../shared/failed-reads'
import { groupsOf, matchesQuery, useSavedQueries } from './lib'
import { SavedQueriesEmpty } from './saved-queries-empty'
import { SavedQueryList } from './saved-query-list'

export function SavedQueriesPage() {
  const { data, isPending, isError, wordsOf } = useSavedQueries()
  const retry = useRetryFailed()
  const [query, setQuery] = useState('')
  const all = data ?? []
  const found = all.filter((saved) => matchesQuery(saved, wordsOf(saved), query.trim()))

  if (isError && !data) {
    return (
      <ErrorState
        title="Saved queries did not load"
        description="Your views are safe; the server did not answer. Try again in a moment."
        onRetry={retry}
      />
    )
  }
  if (!isPending && all.length === 0) return <SavedQueriesEmpty />

  return (
    <Page>
      {!isPending && <TopbarMeta>{formatInteger(all.length)}</TopbarMeta>}
      <Toolbar>
        <ToolbarSpacer />
        <ToolbarSearch
          value={query}
          onValueChange={setQuery}
          placeholder="Name, owner or filter…"
        />
      </Toolbar>
      {isPending ? (
        <DataListSkeleton rows={6} />
      ) : found.length === 0 ? (
        <EmptyState
          size="inline"
          expression="sleeping"
          title="No matches"
          description={`No view mentions “${query.trim()}”.`}
          action={
            <Button size="sm" variant="outline" onClick={() => setQuery('')}>
              Clear search
            </Button>
          }
        />
      ) : (
        <SavedQueryList groups={groupsOf(found)} wordsOf={wordsOf} />
      )}
    </Page>
  )
}
