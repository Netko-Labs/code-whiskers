import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { METRIC_CELL, SERVICE_GRID } from './lib'

const ROWS = 5
const METRICS = ['requests', 'duration', 'logs']

export function ServicesSkeleton() {
  return (
    <div aria-hidden className="@container/list flex flex-col">
      {Array.from({ length: ROWS }, (_, index) => (
        <div
          key={index}
          className={cn(
            SERVICE_GRID,
            'min-h-16 border-rule-soft border-b py-2.5 @max-4xl/list:py-3.5',
          )}
        >
          <Skeleton className={cn('h-3.5', index % 2 ? 'w-24' : 'w-32')} />
          {METRICS.map((metric) => (
            <div key={metric} className={cn(METRIC_CELL, 'flex flex-col gap-2')}>
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-7 w-full" />
            </div>
          ))}
          <Skeleton className="h-3 w-full @max-4xl/list:hidden" />
        </div>
      ))}
    </div>
  )
}
