import { cn } from '@code-whiskers/ui/lib/utils'
import { COLUMN_LABELS } from '@/components/shared/data-list'
import { formatInteger } from '@/components/shared/stats'
import { formatDuration } from '../shared/telemetry-time'
import { PeakText } from '../shared/time-chart'
import { SERVICE_GRID, type ServicesHeaderProps } from './lib'

const HEAD = 'flex min-w-0 items-baseline justify-between gap-2 font-medium @max-2xl/list:hidden'

/** Which time the numbers are from, and what a full-height mark stands for in each column. */
export function ServicesHeader({ scales, children }: ServicesHeaderProps) {
  return (
    <thead className="block">
      <tr
        className={cn(SERVICE_GRID, COLUMN_LABELS, 'min-h-8 content-center items-baseline py-1.5')}
      >
        <th
          scope="col"
          className="flex min-w-0 items-baseline justify-between gap-2 font-medium @max-4xl/list:col-span-3 @max-2xl/list:col-span-2"
        >
          <span className="@max-4xl/list:hidden">Service</span>
          {children}
        </th>
        <th scope="col" className={HEAD}>
          Requests
          {scales && scales.requests > 0 && <PeakText value={formatInteger(scales.requests)} />}
        </th>
        <th scope="col" className={HEAD}>
          p50 to p95
          {scales && scales.p95Ms.top > 0 && (
            <PeakText value={formatDuration(scales.p95Ms.top)} isCut={scales.p95Ms.isCut} />
          )}
        </th>
        <th scope="col" className={HEAD}>
          Log lines
          {scales && scales.logs > 0 && <PeakText value={formatInteger(scales.logs)} />}
        </th>
        <th scope="col" className="text-right font-medium @max-4xl/list:hidden">
          Last heard
        </th>
      </tr>
    </thead>
  )
}
