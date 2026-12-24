import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import type { AlertListSkeletonProps } from './types'
import { TITLE_WIDTHS } from './values'

/** Rules, alerts and destinations keep two lines however wide the list is, so their placeholders do. */
export function AlertListSkeleton({ rows }: AlertListSkeletonProps) {
  return (
    <div aria-hidden className="flex flex-col divide-y divide-rule-soft">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-start gap-3 px-gutter py-2.5">
          <Skeleton className="mt-0.5 size-4 shrink-0 rounded-full" />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex h-5 items-center">
              <Skeleton className={TITLE_WIDTHS[index % TITLE_WIDTHS.length]} />
            </span>
            <span className="flex h-4 items-center">
              <Skeleton className="h-2.5 w-36" />
            </span>
          </span>
          <Skeleton className="h-3 w-16 shrink-0 self-center" />
        </div>
      ))}
    </div>
  )
}
