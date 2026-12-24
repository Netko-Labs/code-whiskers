import { createFileRoute } from '@tanstack/react-router'
import { parseListSearch } from '@/components/console'
import { SavedQueriesPage } from '@/components/console/telemetry'

export const Route = createFileRoute('/console/saved-queries')({
  validateSearch: parseListSearch,
  component: SavedQueriesPage,
})
