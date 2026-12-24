import { cn } from '@code-whiskers/ui/lib/utils'
import { DataList, DataListFooter, DataListHeader } from '@/components/shared/data-list'
import { countOf, formatInteger } from '@/components/shared/stats'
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
      <DataListFooter
        more={
          list.hasMore && {
            noun: 'releases',
            isLoading: list.isLoadingMore,
            isError: list.isMoreError,
            onMore: list.showMore,
          }
        }
      >
        {list.hasMore
          ? `${formatInteger(list.releases.length)} of ${countOf(list.total, 'release')}`
          : FOOTER_NOTE}
      </DataListFooter>
    </div>
  )
}
