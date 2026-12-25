import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { organizationOf } from '../../../shared/console-scope'
import { ShowAllRepositories } from '../../../shared/scope-empty'
import type { MemoryElsewhereProps } from '../lib'

/** No note can show in this scope, whatever is written: say why, and never offer to write one. */
export function MemoryElsewhere({ scope }: MemoryElsewhereProps) {
  const owner = organizationOf(scope)
  if (owner) {
    return (
      <EmptyState
        size="inline"
        expression="sleeping"
        title={`No notes to show for ${scope.repository ?? owner}`}
        description={`Notes belong to an organization, and ${owner} is not one of yours here.`}
        action={<ShowAllRepositories />}
      />
    )
  }

  const [projectId = ''] = scope.projectIds ?? []
  return (
    <EmptyState
      size="inline"
      expression="sleeping"
      title={`No notes for ${scope.label}`}
      description="Reviews read the notes of a repository, and this project is not linked to one."
      action={
        <Link
          to="/console/projects/$projectId"
          params={{ projectId }}
          className={buttonVariants({ size: 'sm' })}
        >
          Link a repository
        </Link>
      }
      secondary={<ShowAllRepositories />}
    />
  )
}
