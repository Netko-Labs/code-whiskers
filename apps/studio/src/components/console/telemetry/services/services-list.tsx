import { ErrorState, NoMatches } from '@/components/shared/empty-state'
import { useMinute } from '@/shared/format-date'
import { QuietWindow } from '../shared/quiet-window'
import {
  busiestOnly,
  matchingServices,
  SERVICES_RANGE_FALLBACK,
  type ServicesToolbarProps,
  sortedServices,
} from './lib'
import { ServicesSkeleton } from './services-skeleton'
import { ServicesTable } from './services-table'

export function ServicesList({ state, needle, onNeedle }: ServicesToolbarProps) {
  const { search, page, isPending, isError, isStale, update, retry } = state
  useMinute()

  if (isPending || (isStale && page?.services.length === 0)) {
    return <ServicesSkeleton search={search} />
  }
  if (isError || !page) return <ErrorState title="Services did not load" onRetry={retry} />
  if (page.services.length === 0) {
    return (
      <QuietWindow
        signal="services"
        search={search}
        fallback={SERVICES_RANGE_FALLBACK}
        isFiltered={!!search.environment}
        onClear={() => update({ environment: undefined })}
        onRange={update}
      />
    )
  }

  const services = sortedServices(matchingServices(page.services, needle), search.sort)
  if (services.length === 0) {
    const busiest = busiestOnly(page)
    return (
      <NoMatches
        noun={busiest ? `service among ${busiest}` : 'service'}
        query={needle}
        onClear={() => onNeedle('')}
      />
    )
  }
  return <ServicesTable state={state} page={page} services={services} />
}
