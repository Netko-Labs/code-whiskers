import { createFileRoute } from '@tanstack/react-router'
import { ProjectList } from '@/components/console'

export const Route = createFileRoute('/console/projects/')({
  component: ProjectList,
})
