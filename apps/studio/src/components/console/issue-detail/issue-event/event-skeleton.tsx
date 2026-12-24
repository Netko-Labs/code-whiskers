import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { SKELETON_CODE_WIDTHS } from '../lib'

/** The stack in its dark pane, one frame open, so the pane is there before its text in both themes. */
export function EventSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <Skeleton className="my-0.5 h-4 w-20" />
      <div className="dark flex flex-col divide-y divide-rule-soft overflow-hidden rounded-xl border border-border bg-canvas">
        <div className="flex h-[61px] flex-col justify-center gap-2.5 px-4">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="h-2.5 w-3/5" />
        </div>
        <div className="flex flex-col gap-2.5 px-4 py-3">
          <Skeleton className="mb-1.5 h-2.5 w-2/5" />
          {SKELETON_CODE_WIDTHS.map((width) => (
            <Skeleton key={width} className={cn('ml-9 h-2.5', width)} />
          ))}
        </div>
        <div className="flex h-9 items-center px-4">
          <Skeleton className="h-2.5 w-1/3" />
        </div>
        <div className="flex h-9 items-center px-4">
          <Skeleton className="h-2.5 w-32" />
        </div>
      </div>
    </div>
  )
}
