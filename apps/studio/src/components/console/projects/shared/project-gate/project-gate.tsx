import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { type ProjectGateProps, useProject } from './lib'

/** Gone and unreadable are two answers, each with its own way on. */
export function ProjectGate({ projectId, skeleton, children }: ProjectGateProps) {
  const { project, isMissing, isError, retry } = useProject(projectId)

  if (project) return children(project)
  if (isMissing) {
    return (
      <EmptyState
        isPageTitle
        expression="confused"
        title="Project not found"
        description="It was deleted, or the address is wrong."
        action={
          <Link
            to="/console/projects"
            activeOptions={{ exact: true }}
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            All projects
          </Link>
        }
      />
    )
  }
  if (isError) {
    return (
      <ErrorState
        isPageTitle
        title="The project did not load"
        description="Whiskers did not answer. Nothing is lost; try again in a moment."
        onRetry={retry}
      />
    )
  }
  return skeleton
}
