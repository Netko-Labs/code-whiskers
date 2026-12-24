import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { KeyValueSkeleton, PageHeaderSkeleton } from '@/components/shared/page'
import { TRACE_COLUMNS } from './lib'

/** Offset and width of each bar, the way a request usually falls apart. */
const BARS = [
  'ml-0 w-full',
  'ml-[4%] w-[92%]',
  'ml-[8%] w-[30%]',
  'ml-[40%] w-[52%]',
  'ml-[46%] w-[20%]',
  'ml-[70%] w-[18%]',
]

export function TraceSkeleton() {
  return (
    <div aria-hidden className="flex flex-col">
      <PageHeaderSkeleton />
      <div className={cn(TRACE_COLUMNS, 'px-gutter pt-2')}>
        <div className="flex flex-col rounded-xl border border-border">
          <span className="h-8 border-border border-b" />
          {BARS.map((bar, index) => (
            <span
              key={bar}
              className="grid h-row-compact grid-cols-[38%_1fr] items-center gap-x-3 px-3"
            >
              <Skeleton
                style={{ marginLeft: Math.min(index, 3) * 14 }}
                className={cn('h-3.5', index % 2 ? 'w-1/2' : 'w-2/3')}
              />
              <Skeleton className={cn('h-2.5', bar)} />
            </span>
          ))}
        </div>
        <KeyValueSkeleton rows={6} className="hidden @5xl/trace:flex" />
      </div>
    </div>
  )
}
