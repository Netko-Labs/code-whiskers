import { DataListSkeleton } from '@/components/shared/data-list'
import { ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { formatInteger } from '@/components/shared/stats'
import { TopbarMeta } from '../../console-topbar'
import { ScopeOnlyToolbar } from '../../shared/scope-gate'
import { isNarrowed, type ReleaseListProps, useReleaseList, useReleaseUpdate } from './lib'
import { ReleaseListEmpty } from './release-list-empty'
import { ReleaseListHeader } from './release-list-header'
import { ReleaseListNoMatch } from './release-list-no-match'
import { ReleaseListRows } from './release-list-rows'
import { ReleaseListToolbar } from './release-list-toolbar'

/** Newest first: did this version break something, and is it out? */
export function ReleaseList({ search }: ReleaseListProps) {
  const list = useReleaseList(search)
  const update = useReleaseUpdate()
  const hasRows = list.releases.length > 0
  const isUnused = !(hasRows || list.isLoading || list.isError || isNarrowed(search))

  return (
    <Page>
      {hasRows && <TopbarMeta>{formatInteger(list.total)}</TopbarMeta>}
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
        <>
          <ReleaseListHeader />
          <DataListSkeleton rows={12} density="columns" />
        </>
      ) : list.isError ? (
        <ErrorState title="Releases did not load" onRetry={list.retry} />
      ) : hasRows ? (
        <ReleaseListRows list={list} />
      ) : isNarrowed(search) && list.projects.length > 0 ? (
        <ReleaseListNoMatch search={search} update={update} />
      ) : (
        <ReleaseListEmpty scope={list.scope} projects={list.projects} />
      )}
    </Page>
  )
}
