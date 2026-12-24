import { createFileRoute } from '@tanstack/react-router'
import { ProjectList, parseListSearch } from '@/components/console'

export const Route = createFileRoute('/console/projects/')({
  validateSearch: parseListSearch,
  component: ProjectList,
})
