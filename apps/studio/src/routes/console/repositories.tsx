import { createFileRoute } from '@tanstack/react-router'
import { parseRepositorySearch, RepositoriesPage } from '@/components/console/code-review'

function RepositoriesRoute() {
  return <RepositoriesPage search={Route.useSearch()} />
}

export const Route = createFileRoute('/console/repositories')({
  validateSearch: parseRepositorySearch,
  component: RepositoriesRoute,
})
