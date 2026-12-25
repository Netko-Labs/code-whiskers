import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { EDGE_LIST } from '@/components/shared/data-list'
import { DirectoryListHeader } from './directory-list-header'
import { COLUMN, PLACE_AND_TICKS, SKELETON_ROWS } from './lib'

export function CodebaseMapSkeleton() {
  return (
    <>
      <DirectoryListHeader />
      <div aria-hidden className={cn('@container/list flex flex-col', EDGE_LIST)}>
        {SKELETON_ROWS.map(([place, ticks]) => (
          <div key={place} className="flex gap-3 px-gutter py-2">
            <span className={PLACE_AND_TICKS}>
              <span className="flex flex-col gap-1 py-1">
                <Skeleton className={cn('h-3.5 max-w-full', place)} />
                <Skeleton className="h-2.5 w-28" />
              </span>
              <Skeleton className={cn('h-4 self-center', ticks)} />
            </span>
            {[COLUMN.total, COLUMN.pulls, COLUMN.last].map((column) => (
              <span key={column} className={cn(column, 'shrink-0 self-center')}>
                <Skeleton className="ml-auto h-3 w-6" />
              </span>
            ))}
            <span className="w-3.5 shrink-0" />
          </div>
        ))}
      </div>
    </>
  )
}
