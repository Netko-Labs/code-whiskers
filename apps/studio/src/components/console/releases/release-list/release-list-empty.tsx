import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { DeploySnippet } from '../../shared/release-ui'
import { NoProjectInScope } from '../../shared/scope-empty'
import type { ReleaseListEmptyProps } from './lib'

/** Nothing reported yet: the two ways a release appears, with the deploy line ready to copy. */
export function ReleaseListEmpty({ scope, projects }: ReleaseListEmptyProps) {
  const [project] = projects

  if (!project && scope.value) {
    return (
      <NoProjectInScope
        scope={scope}
        reason="A release comes from a project's events and deploys."
      />
    )
  }
  if (!project) {
    return (
      <EmptyState
        title="No releases yet"
        description="A release appears when a project sends an event that names one, or reports a deploy."
        action={
          <Link to="/console/projects/new" className={buttonVariants({ size: 'sm' })}>
            Set up a project
          </Link>
        }
      />
    )
  }
  return (
    <EmptyState
      title="No releases yet"
      description={
        <>
          Set <code className="font-mono">release</code> in <code>Sentry.init</code>, or report each
          deploy to {project.name} from CI. The first one lands here with its commits.
        </>
      }
    >
      <DeploySnippet project={project} className="mt-2 w-full max-w-[640px] text-left" />
    </EmptyState>
  )
}
