import { Button } from '@code-whiskers/ui/components/button'
import { DataListSkeleton } from '@/components/shared/data-list'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { TopbarMeta } from '../../console-topbar'
import { ScopeOnlyToolbar } from '../../shared/scope-gate'
import { isFiltered, type ReleaseListProps, useReleaseList, useReleaseUpdate } from './lib'
import { ReleaseListEmpty } from './release-list-empty'
import { ReleaseListRows } from './release-list-rows'
import { ReleaseListToolbar } from './release-list-toolbar'

/** Newest first: did this version break something, and is it out? */
export function ReleaseList({ search }: ReleaseListProps) {
  const list = useReleaseList(search)
  const update = useReleaseUpdate()
  const hasRows = list.releases.length > 0
  const isUnused = !(hasRows || list.isLoading || list.isError || isFiltered(search))

  return (
    <Page>
      {hasRows && <TopbarMeta>{list.total.toLocaleString()}</TopbarMeta>}
      {isUnused ? (
        <ScopeOnlyToolbar />
      ) : (
        <ReleaseListToolbar
          search={search}
          update={update}
          environments={list.environments}
          projectName={list.projectName}
        />
      )}
      {list.isLoading ? (
        <DataListSkeleton rows={12} />
      ) : list.isError ? (
        <ErrorState
          title="Releases did not load"
          description="Whiskers did not answer. Nothing is lost; try again in a moment."
          onRetry={list.retry}
        />
      ) : hasRows ? (
        <ReleaseListRows list={list} />
      ) : isFiltered(search) && list.projects.length > 0 ? (
        <EmptyState
          size="inline"
          expression="sleeping"
          title="No matches"
          description="No release fits these filters."
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                update({
                  show: undefined,
                  environment: undefined,
                  project: undefined,
                  q: undefined,
                })
              }
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <ReleaseListEmpty scope={list.scope} projects={list.projects} />
      )}
    </Page>
  )
}
