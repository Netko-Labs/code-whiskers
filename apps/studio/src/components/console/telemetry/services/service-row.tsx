import { cn } from '@code-whiskers/ui/lib/utils'
import { ROW_CONTROL } from '@/components/shared/data-list'
import { formatAge } from '@/shared/format-date'
import { formatStamp } from '../shared/telemetry-time'
import { windowOf } from '../shared/time-chart'
import {
  METRIC_CELL,
  NAME_CELL,
  readingOf,
  SERVICE_GRID,
  type ServiceRowProps,
  windowSearch,
} from './lib'
import { DurationCell, LinesCell, RequestsCell } from './service-cells'
import { ServiceIdentity } from './service-identity'

/** One service on the scales they share. The row opens what it did, a number what it counts. */
export function ServiceRow({ service, scales, columns, cursor, search }: ServiceRowProps) {
  const read =
    cursor.span ?? (cursor.active === null ? null : { start: cursor.active, end: cursor.active })
  const link = { ...windowSearch(search), service: service.service }
  const shared = {
    service,
    reading: readingOf(service, columns, read),
    columns,
    cursor,
    link: { ...link, ...(read && windowOf(columns, read)) },
  }
  const { lastSeen } = service

  return (
    <tr
      data-slot="data-row"
      className={cn(
        SERVICE_GRID,
        'relative min-h-16 scroll-mt-12 border-rule-soft border-b py-2.5 transition-colors duration-fast hover:bg-surface-hover @max-4xl/list:py-3.5',
      )}
    >
      <th scope="row" className={cn(NAME_CELL, 'text-left font-normal')}>
        <ServiceIdentity service={service} link={link} />
      </th>
      <td className={cn(METRIC_CELL, '@max-4xl/list:order-2')}>
        <RequestsCell {...shared} peak={scales.requests} />
      </td>
      <td className={cn(METRIC_CELL, '@max-4xl/list:order-3')}>
        <DurationCell {...shared} peak={scales.p95Ms.top} />
      </td>
      <td className={cn(METRIC_CELL, '@max-4xl/list:order-4')}>
        <LinesCell {...shared} peak={scales.logs} />
      </td>
      <td className="text-right font-mono text-2xs text-muted-foreground tabular-nums leading-5 @max-4xl/list:order-1">
        {lastSeen && (
          <time
            dateTime={lastSeen.toISOString()}
            title={`Last heard ${formatStamp(lastSeen)}`}
            className={cn(ROW_CONTROL, 'whitespace-nowrap')}
          >
            {formatAge(lastSeen)}
          </time>
        )}
      </td>
    </tr>
  )
}
