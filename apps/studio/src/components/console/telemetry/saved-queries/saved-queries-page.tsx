import { DataListSkeleton } from '@/components/shared/data-list'
import { ErrorState, LoadNote, NoMatches } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { formatInteger } from '@/components/shared/stats'
import { Toolbar, ToolbarSearch, ToolbarSpacer } from '@/components/shared/toolbar'
import type { SavedQuery } from '@/integrations/studio-api'
import { TopbarMeta } from '../../console-topbar'
import { useRetryFailed } from '../../shared/failed-reads'
import { useListSearch } from '../../shared/list-search'
import { ShowAllRepositories } from '../../shared/scope-empty'
import { EmptyInScope } from '../../shared/scope-gate'
import { groupsOf, matchesQuery, useSavedQueries } from './lib'
import { SavedQueriesEmpty } from './saved-queries-empty'
import { SavedQueryList } from './saved-query-list'

export function SavedQueriesPage() {
  const { scope, all, views, isLoading, wordsOf, membership } = useSavedQueries()
  const retry = useRetryFailed()
  const [query, setQuery] = useListSearch()
  const isMatch = (saved: SavedQuery) => matchesQuery(saved, wordsOf(saved), query.trim())
  const found = views.filter(isMatch)

  const isEmpty = views.length === 0
  const isWaiting = isLoading || (isEmpty && membership.isLoading)
  const isOwnerUnread = isEmpty && membership.isFailed
  if (!isWaiting && !isOwnerUnread && all && isEmpty) {
    return (
      <EmptyInScope
        scope={scope}
        subject="Shared queries"
        firstRun={all.length === 0 && <SavedQueriesEmpty />}
        title={`No saved queries in ${scope.label}`}
        description={`What you save for yourself or share with ${scope.label} opens from here.`}
      />
    )
  }

  return (
    <Page>
      {membership.foreignOwner !== undefined && found.length > 0 && (
        <TopbarMeta>{formatInteger(found.length)}</TopbarMeta>
      )}
      <Toolbar>
        <ToolbarSpacer />
        <ToolbarSearch
          value={query}
          onValueChange={setQuery}
          placeholder="Name, owner or filter…"
        />
      </Toolbar>
      {membership.isFailed && !isEmpty && (
        <LoadNote isStrip onRetry={retry}>
          Your organizations did not load.
        </LoadNote>
      )}
      {isWaiting ? (
        <DataListSkeleton rows={6} hasLead={false} />
      ) : !all || isOwnerUnread ? (
        <ErrorState
          title={`${all ? 'Your organizations' : 'Saved queries'} did not load`}
          onRetry={retry}
        />
      ) : found.length === 0 ? (
        <NoMatches
          noun="query"
          query={query}
          onClear={() => setQuery('')}
          action={all.some(isMatch) && <ShowAllRepositories scope={scope} />}
        />
      ) : (
        <SavedQueryList groups={groupsOf(found)} wordsOf={wordsOf} preferredTeam={scope.picked} />
      )}
    </Page>
  )
}
