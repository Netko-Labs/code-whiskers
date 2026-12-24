import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import {
  type DataListSkeletonProps,
  EDGE_LIST,
  INSET_LIST,
  ROW_DENSITY,
  ROW_LINES,
  ROW_TEXT,
  SKELETON_TITLE_WIDTHS,
} from './lib'

/** Folds and measures like the rows it stands in for, so nothing moves when they arrive. */
export function DataListSkeleton({
  rows = 8,
  density = 'default',
  hasLead = true,
  isInset = false,
  className,
}: DataListSkeletonProps) {
  const isTwoLine = density === 'auto'

  return (
    <div
      aria-hidden
      className={cn('@container/list flex flex-col', isInset ? INSET_LIST : EDGE_LIST, className)}
    >
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={cn('flex gap-3 px-gutter', ROW_DENSITY[density])}>
          {hasLead && <Skeleton className="my-0.5 size-4 shrink-0 rounded-full" />}
          <span data-slot="row-text" className={isTwoLine ? ROW_LINES : ROW_TEXT}>
            <span className={cn('flex h-5 items-center', !isTwoLine && '@min-2xl/list:flex-1')}>
              <Skeleton
                className={cn('h-3.5', SKELETON_TITLE_WIDTHS[index % SKELETON_TITLE_WIDTHS.length])}
              />
            </span>
            <span className="flex h-4 items-center">
              <Skeleton className="h-2.5 w-24" />
            </span>
          </span>
          <Skeleton className="my-1 h-3 w-8 shrink-0" />
        </div>
      ))}
    </div>
  )
}
