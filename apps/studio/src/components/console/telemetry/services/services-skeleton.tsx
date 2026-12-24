import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { rangeLabel } from '../shared/telemetry-time'
import {
  METRIC_CELL,
  NAME_CELL,
  SERVICE_GRID,
  SERVICES_RANGE_FALLBACK,
  type ServicesSkeletonProps,
} from './lib'
import { ServicesHeader } from './services-header'

const ROWS = 5
const METRICS = ['requests', 'duration', 'logs']

export function ServicesSkeleton({ search }: ServicesSkeletonProps) {
  return (
    <div aria-hidden className="@container/list flex flex-col">
      <table className="block min-w-0">
        <ServicesHeader>
          <span>{rangeLabel(search, SERVICES_RANGE_FALLBACK)}</span>
        </ServicesHeader>
      </table>
      {Array.from({ length: ROWS }, (_, index) => (
        <div
          key={index}
          className={cn(
            SERVICE_GRID,
            'min-h-16 border-rule-soft border-b py-2.5 @max-4xl/list:py-3.5',
          )}
        >
          <div className={cn(NAME_CELL, '@max-4xl/list:col-span-3')}>
            <Skeleton className={cn('h-3.5', index % 2 ? 'w-24' : 'w-32')} />
          </div>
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
