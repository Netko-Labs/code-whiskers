import { createFileRoute } from '@tanstack/react-router'
import { parseServicesSearch, ServicesPage } from '@/components/console/telemetry'

function ServicesRoute() {
  return <ServicesPage search={Route.useSearch()} />
}

export const Route = createFileRoute('/console/services')({
  validateSearch: parseServicesSearch,
  component: ServicesRoute,
})
