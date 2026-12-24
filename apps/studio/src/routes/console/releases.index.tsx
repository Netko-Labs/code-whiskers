import { createFileRoute } from '@tanstack/react-router'
import { parseReleaseListSearch, ReleaseList } from '@/components/console'

function ReleasesRoute() {
  return <ReleaseList search={Route.useSearch()} />
}

export const Route = createFileRoute('/console/releases/')({
  validateSearch: parseReleaseListSearch,
  component: ReleasesRoute,
})
