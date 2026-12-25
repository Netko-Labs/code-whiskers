import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { DataGroupHeader, EDGE_LIST } from '@/components/shared/data-list'
import { COLUMN, SKELETON_NAMES } from './lib'
import { RepositoryListHeader } from './repository-list-header'

export function RepositoriesSkeleton() {
  return (
    <>
      <RepositoryListHeader />
      <div aria-hidden className={cn('@container/list flex flex-col', EDGE_LIST)}>
        <DataGroupHeader label={<Skeleton className="h-3 w-20" />} />
        {SKELETON_NAMES.map((width) => (
          <div key={width} className="flex items-center gap-3 px-gutter py-2">
            <span className="flex min-w-0 flex-1 flex-col gap-1 py-1">
              <Skeleton className={cn('h-3.5', width)} />
              <Skeleton className="h-2.5 w-44" />
            </span>
            <span className={COLUMN.review}>
              <Skeleton className="h-3 w-20" />
            </span>
            {[COLUMN.reviews, COLUMN.docs, COLUMN.unreviewed, COLUMN.merging].map((column) => (
              <span key={column} className={column}>
                <Skeleton className="h-3.5 w-16" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}
