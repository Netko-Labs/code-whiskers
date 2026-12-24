import { Button } from '@code-whiskers/ui/components/button'
import { EmptyState, NoMatches } from '@/components/shared/empty-state'
import { hasFilters, NO_RELEASE_FILTERS, type ReleaseListNoMatchProps } from './lib'

/** Nothing under "With open issues" is good news as long as no filter is what hides them. */
export function ReleaseListNoMatch({ search, update }: ReleaseListNoMatchProps) {
  if (!hasFilters(search)) {
    return (
      <EmptyState
        size="inline"
        expression="sleeping"
        title="No open issues"
        description="Everything a release broke or brought back is resolved or archived."
        action={
          <Button size="sm" variant="outline" onClick={() => update({ show: undefined })}>
            All releases
          </Button>
        }
      />
    )
  }
  return (
    <NoMatches
      noun={search.show ? 'release with open issues' : 'release'}
      query={search.q}
      isFiltered={Boolean(search.environment || search.project)}
      onClear={() => update(NO_RELEASE_FILTERS)}
    />
  )
}
