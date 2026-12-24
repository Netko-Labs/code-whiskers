import { createFileRoute } from '@tanstack/react-router'
import { ActivityPage, parseActivitySearch } from '@/components/console'

function ActivityRoute() {
  return <ActivityPage search={Route.useSearch()} />
}

export const Route = createFileRoute('/console/alerts/activity')({
  validateSearch: parseActivitySearch,
  component: ActivityRoute,
})
