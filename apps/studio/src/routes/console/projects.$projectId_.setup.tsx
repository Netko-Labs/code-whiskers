import { createFileRoute } from '@tanstack/react-router'
import { ProjectSetupPage, parseSetupSearch } from '@/components/console'

function ProjectSetupRoute() {
  const { projectId } = Route.useParams()
  return <ProjectSetupPage key={projectId} projectId={projectId} search={Route.useSearch()} />
}

export const Route = createFileRoute('/console/projects/$projectId_/setup')({
  validateSearch: parseSetupSearch,
  component: ProjectSetupRoute,
})
