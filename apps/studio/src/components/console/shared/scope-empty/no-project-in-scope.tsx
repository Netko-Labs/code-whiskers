import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { ShowAllRepositories } from './show-all-repositories'
import type { NoProjectInScopeProps } from './types'

/** The scope covers no project, though others may be busy: name it, and lead out of it. */
export function NoProjectInScope({ scope, reason }: NoProjectInScopeProps) {
  if (!scope.repository) {
    return (
      <EmptyState
        expression="confused"
        title={`${scope.label} not found`}
        description="It was deleted, or the address is wrong."
        action={<ShowAllRepositories />}
      />
    )
  }
  return (
    <EmptyState
      title={`No project for ${scope.repository}`}
      description={
        <>{reason} Create a project for this repository, or link an existing one from its page.</>
      }
      action={
        <Link to="/console/projects/new" className={buttonVariants({ size: 'sm' })}>
          Set up a project
        </Link>
      }
      secondary={<ShowAllRepositories />}
    />
  )
}
