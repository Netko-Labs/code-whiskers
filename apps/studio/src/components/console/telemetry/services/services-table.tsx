import { cn } from '@code-whiskers/ui/lib/utils'
import { DataListFooter, useListKeys } from '@/components/shared/data-list'
import { rangeLabel } from '../shared/telemetry-time'
import { TimeMoment, useTimeCursor, windowOf } from '../shared/time-chart'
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
  const keys = useListKeys<HTMLTableSectionElement>()

  return (
    <div
      onPointerLeave={cursor.onPointerLeave}
      className={cn(
        '@container/list flex min-w-0 flex-col transition-opacity duration-base',
        isStale && 'opacity-50',
      )}
    >
      <table aria-label="Services" className="block min-w-0">
        <ServicesHeader scales={scales}>
          <TimeMoment
            columns={columns}
            cursor={cursor}
            whole={rangeLabel(search, SERVICES_RANGE_FALLBACK)}
            describe={(span) => describeServices(services, columns, span)}
          />
        </ServicesHeader>
        <tbody {...keys} className="block">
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
      <DataListFooter>
        {servicesNote(services.length, page)}.
        {busiestOnly(page) && (
          <>
            {' '}
            Give every instance of a service the same{' '}
            <code className="font-mono">service.name</code>.
          </>
        )}
        {isAnonymous(services) && (
          <>
            {' '}
            To see what runs where, set <code className="font-mono">service.version</code> and{' '}
            <code className="font-mono">deployment.environment.name</code> in{' '}
            <code className="font-mono">OTEL_RESOURCE_ATTRIBUTES</code>.
          </>
        )}
      </DataListFooter>
    </div>
  )
}
