import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { LINE_GRID } from './lib'

const MESSAGE_WIDTHS = ['w-3/5', 'w-2/5', 'w-4/5', 'w-1/2', 'w-1/3', 'w-2/3']
const ROWS = 16

/** Rows of the same shape and height as the lines that take their place. */
export function LogsSkeleton() {
  return (
    <div aria-hidden className="@container/list flex flex-col">
      {Array.from({ length: ROWS }, (_, index) => (
        <div
          key={index}
          className={cn('h-[31px] items-center border-rule-soft border-b', LINE_GRID)}
        >
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-24 @max-2xl/list:w-full" />
          <Skeleton className="h-3 w-8" />
          <Skeleton className={cn('h-3', MESSAGE_WIDTHS[index % MESSAGE_WIDTHS.length])} />
        </div>
      ))}
    </div>
  )
}
