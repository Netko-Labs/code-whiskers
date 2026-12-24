import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { TRACE_GRID } from './lib'

const NAME_WIDTHS = ['w-1/2', 'w-1/3', 'w-2/5', 'w-3/5']
const BAR_WIDTHS = ['w-1/3', 'w-2/3', 'w-1/4', 'w-1/2', 'w-5/6']
const ROWS = 14

export function TracesSkeleton() {
  return (
    <div aria-hidden className="@container/list flex flex-col">
      {Array.from({ length: ROWS }, (_, index) => (
        <div key={index} className={cn('h-row border-rule-soft border-b', TRACE_GRID)}>
          <Skeleton className={cn('h-3.5', NAME_WIDTHS[index % NAME_WIDTHS.length])} />
          <span />
          <Skeleton className={cn('h-1.5', BAR_WIDTHS[index % BAR_WIDTHS.length])} />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-full" />
        </div>
      ))}
    </div>
  )
}
