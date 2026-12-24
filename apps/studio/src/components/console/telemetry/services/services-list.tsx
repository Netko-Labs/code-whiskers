import { Button } from '@code-whiskers/ui/components/button'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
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

  if (isPending || (isStale && page?.services.length === 0)) return <ServicesSkeleton />
  if (isError || !page) return <ErrorState onRetry={retry} />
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
      <EmptyState
        size="inline"
        expression="sleeping"
        title="No service matches"
        description={busiest && `Searched ${busiest}.`}
        action={
          <Button size="sm" variant="outline" onClick={() => onNeedle('')}>
            Clear search
          </Button>
        }
      />
    )
  }
  return <ServicesTable state={state} page={page} services={services} />
}
