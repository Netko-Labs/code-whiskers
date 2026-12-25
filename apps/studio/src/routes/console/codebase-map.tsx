import { createFileRoute } from '@tanstack/react-router'
import { CodebaseMapPage, parseCodebaseMapSearch } from '@/components/console/code-review'

function CodebaseMapRoute() {
  return <CodebaseMapPage search={Route.useSearch()} />
}

export const Route = createFileRoute('/console/codebase-map')({
  validateSearch: parseCodebaseMapSearch,
  component: CodebaseMapRoute,
})
