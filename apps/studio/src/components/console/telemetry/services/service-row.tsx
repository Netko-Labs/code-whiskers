import { cn } from '@code-whiskers/ui/lib/utils'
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

/** One service on the scales all of them share. Every number opens the traces or lines behind it. */
export function ServiceRow({ service, scales, columns, cursor, search }: ServiceRowProps) {
  const read =
    cursor.span ?? (cursor.active === null ? null : { start: cursor.active, end: cursor.active })
  const shared = {
    service,
    reading: readingOf(service, columns, read),
    columns,
    cursor,
    link: {
      ...windowSearch(search),
      ...(read && windowOf(columns, read)),
      service: service.service,
    },
  }
  const { lastSeen } = service

  return (
    <tr
      className={cn(
        SERVICE_GRID,
        'min-h-16 border-rule-soft border-b py-2.5 transition-colors duration-fast hover:bg-surface-hover @max-4xl/list:py-3.5',
      )}
    >
      <th scope="row" className={cn(NAME_CELL, 'text-left font-normal')}>
        <ServiceIdentity service={service} />
      </th>
      <td className={cn(METRIC_CELL, '@max-4xl/list:order-2')}>
        <RequestsCell {...shared} peak={scales.requests} />
      </td>
      <td
        className={cn(
          METRIC_CELL,
          '@max-4xl/list:order-3',
          service.requests === 0 && '@max-2xl/list:hidden',
        )}
      >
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
            className="whitespace-nowrap"
          >
            {formatAge(lastSeen)}
          </time>
        )}
      </td>
    </tr>
  )
}
