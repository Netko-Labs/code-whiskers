import { cn } from '@code-whiskers/ui/lib/utils'
import { DataList, DataListFooter } from '@/components/shared/data-list'
import { countOf, formatInteger } from '@/components/shared/stats'
import { useMinute } from '@/shared/format-date'
import { busiestDayOf, FOOTER_NOTE, type ReleaseListRowsProps, WHOLE_RELEASE_NOTE } from './lib'
import { ReleaseListHeader } from './release-list-header'
import { ReleaseListRow } from './release-list-row'

export function ReleaseListRows({ list }: ReleaseListRowsProps) {
  useMinute()
  const scale = busiestDayOf(list.releases)
  const hasProjectNames = list.projects.length > 1
  const note = list.isOfEnvironment ? WHOLE_RELEASE_NOTE : FOOTER_NOTE

  return (
    <div
      aria-busy={list.isStale}
      className={cn('transition-opacity duration-base', list.isStale && 'opacity-60')}
    >
      <ReleaseListHeader />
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
          : note}
      </DataListFooter>
    </div>
  )
}
