import { ErrorState, LoadNote, NoMatches } from '@/components/shared/empty-state'
import { useMinute } from '@/shared/format-date'
import { EmptyInScope } from '../../shared/scope-gate'
import { NothingReviewed } from '../shared/nothing-reviewed'
import { NoRepositoryInScope } from '../shared/repository-scope'
import { CodebaseMapSkeleton } from './codebase-map-skeleton'
import { DirectoryList } from './directory-list'
import { type CodebaseMapBodyProps, unsureNoMatch } from './lib'

/** Why there is no map, or the map with what is wrong with it. */
export function CodebaseMapBody({ map, filter }: CodebaseMapBodyProps) {
  useMinute()
  if (map.view === 'loading') return <CodebaseMapSkeleton />
  if (map.view === 'failed') {
    return <ErrorState title="The codebase map did not load" onRetry={map.retry} />
  }
  if (map.view === 'no-repository') {
    return <NoRepositoryInScope reason="Its findings are mapped here from then on." />
  }
  if (map.view === 'empty-scope') {
    return (
      <EmptyInScope
        title={`No findings in ${map.scope.label}`}
        description="No review raised one there in the last 90 days."
      />
    )
  }
  if (map.view === 'unused') {
    return (
      <NothingReviewed
        title="No findings yet"
        subject="Findings"
        setup="Turn reviews on for a repository. Every finding is counted by the directory it is in, so the places that keep needing attention stand out."
        waiting="Every finding of the last 90 days is counted by the directory it is in, so the places that keep needing attention stand out."
      />
    )
  }
  if (map.view === 'no-matches') {
    return (
      <NoMatches
        noun="directory"
        query={filter.query}
        isFiltered={filter.isBlockingOnly}
        description={unsureNoMatch(filter.query, map.areOwnersKnown)}
        onClear={filter.clear}
      />
    )
  }

  return (
    <>
      {map.isRefreshFailed && (
        <LoadNote isStrip onRetry={map.retry}>
          This map may be out of date: the last refresh did not go through.
        </LoadNote>
      )}
      <DirectoryList rows={map.rows} scale={map.scale} scope={map.scope} />
    </>
  )
}
