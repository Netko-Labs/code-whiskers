import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { EDGE_LIST } from '@/components/shared/data-list'
import { COLUMN, SKELETON_ROWS } from './lib'

/** The row's own two lines and columns, so nothing moves when the issues land. */
export function IssueListSkeleton() {
  return (
    <div aria-hidden className={cn('@container/list flex flex-col', EDGE_LIST)}>
      {SKELETON_ROWS.map(([title, culprit], index) => (
        <div key={index} className="flex items-center gap-3 px-gutter py-2">
          <Skeleton className="mt-0.5 size-4 shrink-0 self-start rounded-full" />
          <span className="flex min-w-0 flex-1 flex-col gap-1 py-1">
            <Skeleton className={cn('h-3.5', title)} />
            <Skeleton className={cn('h-2.5', culprit)} />
          </span>
          <span className="flex shrink-0 items-center gap-4 @max-2xl/list:hidden">
            <span className={COLUMN.trend}>
              <Skeleton className="h-5 w-full" />
            </span>
            {(['events', 'users', 'lastSeen', 'firstSeen'] as const).map((column) => (
              <span key={column} className={COLUMN[column]}>
                <Skeleton className="ml-auto h-3 w-8" />
              </span>
            ))}
            <span className={COLUMN.assignee}>
              <Skeleton className="size-5 rounded-full" />
            </span>
          </span>
        </div>
      ))}
    </div>
  )
}
