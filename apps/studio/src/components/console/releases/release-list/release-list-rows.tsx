import { cn } from '@code-whiskers/ui/lib/utils'
import { DataList, DataListHeader } from '@/components/shared/data-list'
import { ListRest } from '../shared/list-rest'
import { busiestDayOf, COLUMN, FOOTER_NOTE, type ReleaseListRowsProps } from './lib'
import { ReleaseListRow } from './release-list-row'

export function ReleaseListRows({ list }: ReleaseListRowsProps) {
  const scale = busiestDayOf(list.releases)
  const hasProjectNames = list.projects.length > 1

  return (
    <div
      aria-busy={list.isStale}
      className={cn('transition-opacity duration-base', list.isStale && 'opacity-60')}
    >
      <div aria-hidden className="@container/list">
        <DataListHeader className="@max-2xl/list:hidden">
          <span className="w-4 shrink-0" />
          <span className="flex-1">Version</span>
          <span className={COLUMN.outcome}>Issues</span>
          <span className={COLUMN.events}>Events, 14 days</span>
          <span className={COLUMN.places}>Where it runs</span>
          <span className={COLUMN.age}>Age</span>
        </DataListHeader>
      </div>
      <DataList label="Releases">
        {list.releases.map((release) => (
          <ReleaseListRow
            key={release.id}
            release={release}
            projectName={hasProjectNames ? list.projectName(release.projectId) : undefined}
            scale={scale}
          />
        ))}
      </DataList>
      <ListRest
        shown={list.releases.length}
        total={list.total}
        noun="releases"
        hasMore={list.hasMore}
        isLoading={list.isLoadingMore}
        isError={list.isMoreError}
        onMore={list.showMore}
        className="px-gutter pt-3"
      />
      <p className="m-0 px-gutter py-3 text-2xs text-faint">{FOOTER_NOTE}</p>
    </div>
  )
}
