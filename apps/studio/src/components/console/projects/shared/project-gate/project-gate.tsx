import { ErrorState, NotFound } from '@/components/shared/empty-state'
import { useMinute } from '@/shared/format-date'
import { useTabName } from '../../../console-topbar'
import { type ProjectGateProps, useProject } from './lib'

/** Gone and unreadable are two answers, each with its own way on. */
export function ProjectGate({ projectId, skeleton, children }: ProjectGateProps) {
  const { project, isMissing, isError, retry } = useProject(projectId)
  useTabName(project?.name)
  useMinute()

  if (project) return children(project)
  if (isMissing) {
    return <NotFound noun="Project" back={{ to: '/console/projects', label: 'All projects' }} />
  }
  if (isError) {
    return <ErrorState isPageTitle title="The project did not load" onRetry={retry} />
  }
  return (
    <>
      <h1 className="sr-only">Project</h1>
      {skeleton}
    </>
  )
}
