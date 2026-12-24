import { createFileRoute } from '@tanstack/react-router'
import { MemoryPage, parseMemorySearch } from '@/components/console/code-review'

function MemoryRoute() {
  return <MemoryPage search={Route.useSearch()} />
}

export const Route = createFileRoute('/console/memory')({
  validateSearch: parseMemorySearch,
  component: MemoryRoute,
})
