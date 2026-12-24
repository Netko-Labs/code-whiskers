import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger } from '@/components/shared/stats'
import { formatDuration } from '../shared/telemetry-time'
import { PeakText, TimeMoment } from '../shared/time-chart'
import { SERVICE_GRID, type ServicesHeaderProps } from './lib'

const HEAD = 'flex min-w-0 items-baseline justify-between gap-2 font-normal @max-4xl/list:hidden'

/** Which time the numbers are from, and what a full-height mark stands for in each column. */
export function ServicesHeader({ scales, columns, cursor, whole, describe }: ServicesHeaderProps) {
  return (
    <thead className="block">
      <tr
        className={cn(
          SERVICE_GRID,
          'min-h-8 border-border border-b py-1.5 text-2xs text-muted-foreground',
        )}
      >
        <th scope="col" className="min-w-0 truncate text-left font-normal @max-4xl/list:col-span-2">
          <TimeMoment columns={columns} cursor={cursor} whole={whole} describe={describe} />
        </th>
        <th scope="col" className={HEAD}>
          Requests
          {scales.requests > 0 && <PeakText value={formatInteger(scales.requests)} />}
        </th>
        <th scope="col" className={HEAD}>
          p50 to p95
          {scales.p95Ms.top > 0 && (
            <PeakText value={formatDuration(scales.p95Ms.top)} isCut={scales.p95Ms.isCut} />
          )}
        </th>
        <th scope="col" className={HEAD}>
          Log lines
          {scales.logs > 0 && <PeakText value={formatInteger(scales.logs)} />}
        </th>
        <th scope="col" className="text-right font-normal @max-4xl/list:hidden">
          Heard
        </th>
      </tr>
    </thead>
  )
}
