import { cn } from '@code-whiskers/ui/lib/utils'
import { rangeLabel } from '../shared/telemetry-time'
import { useTimeCursor, windowOf } from '../shared/time-chart'
import {
  busiestOnly,
  describeServices,
  isAnonymous,
  SERVICES_RANGE_FALLBACK,
  type ServicesTableProps,
  scalesOf,
  serviceColumns,
  servicesNote,
} from './lib'
import { ServiceRow } from './service-row'
import { ServicesHeader } from './services-header'

/**
 * Every service on the same scales and the same clock. Pointing at any of the small charts reads
 * that moment in all of them; the table is its own readout.
 */
export function ServicesTable({ state, page, services }: ServicesTableProps) {
  const { search, update, isStale } = state
  const columns = serviceColumns(page)
  const cursor = useTimeCursor(columns.count, (span) => update(windowOf(columns, span)))
  const scales = scalesOf(services)

  return (
    <div
      onPointerLeave={cursor.onPointerLeave}
      className={cn(
        '@container/list flex min-w-0 flex-col transition-opacity duration-base',
        isStale && 'opacity-50',
      )}
    >
      <table aria-label="Services" className="block min-w-0">
        <ServicesHeader
          scales={scales}
          columns={columns}
          cursor={cursor}
          whole={rangeLabel(search, SERVICES_RANGE_FALLBACK)}
          describe={(span) => describeServices(services, columns, span)}
        />
        <tbody className="block">
          {services.map((service) => (
            <ServiceRow
              key={service.service}
              service={service}
              scales={scales}
              columns={columns}
              cursor={cursor}
              search={search}
            />
          ))}
        </tbody>
      </table>
      <p className="m-0 flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 px-gutter py-2.5 text-2xs text-muted-foreground">
        <span className="tabular-nums">{servicesNote(services.length, page)}</span>
        {busiestOnly(page) && (
          <span>
            Give every instance of a service the same{' '}
            <code className="font-mono">service.name</code>.
          </span>
        )}
        {isAnonymous(services) && (
          <span>
            To see what runs where, set <code className="font-mono">service.version</code> and{' '}
            <code className="font-mono">deployment.environment.name</code> in{' '}
            <code className="font-mono">OTEL_RESOURCE_ATTRIBUTES</code>.
          </span>
        )}
      </p>
    </div>
  )
}
