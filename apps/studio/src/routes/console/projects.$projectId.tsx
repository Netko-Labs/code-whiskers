import { createFileRoute } from '@tanstack/react-router'
import { ProjectPage } from '@/components/console'

function ProjectRoute() {
  const { projectId } = Route.useParams()
  return <ProjectPage key={projectId} projectId={projectId} />
}

export const Route = createFileRoute('/console/projects/$projectId')({
  component: ProjectRoute,
})
