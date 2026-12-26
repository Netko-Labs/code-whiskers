import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { EDGE_LIST } from '@/components/shared/data-list'
import { FOLDED_LINE, LINE_GRID } from './lib'

const MESSAGE_WIDTHS = ['w-3/5', 'w-2/5', 'w-4/5', 'w-1/2', 'w-1/3', 'w-2/3']
const ROWS = 16
/** A bar in the middle of its line of text. */
const LINE = 'flex h-[18px] items-center'

/** Rows of the same shape and height as the lines that take their place, folded or not. */
export function LogsSkeleton() {
  return (
    <div aria-hidden className={cn('@container/list flex flex-col', EDGE_LIST)}>
      {Array.from({ length: ROWS }, (_, index) => (
        <div
          key={index}
          className={cn('h-row-compact items-center @max-2xl/list:h-auto', LINE_GRID, FOLDED_LINE)}
        >
          <span className={LINE}>
            <Skeleton className="h-3 w-full @max-2xl/list:w-[86px]" />
          </span>
          <span className={cn(LINE, '@max-2xl/list:order-2 @max-2xl/list:flex-1')}>
            <Skeleton className="h-3 w-24" />
          </span>
          <span className={cn(LINE, '@max-2xl/list:order-1')}>
            <Skeleton className="h-3 w-8" />
          </span>
          <span className={cn(LINE, '@max-2xl/list:order-3 @max-2xl/list:basis-full')}>
            <Skeleton className={cn('h-3', MESSAGE_WIDTHS[index % MESSAGE_WIDTHS.length])} />
          </span>
        </div>
      ))}
    </div>
  )
}
