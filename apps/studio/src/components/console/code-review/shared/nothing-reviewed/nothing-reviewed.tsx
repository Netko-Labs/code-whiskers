import { buttonVariants } from '@code-whiskers/ui/components/button'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { CodeText } from '@/components/shared/prose'
import { countOf } from '@/components/shared/stats'
import {
  instanceReviewerQuery,
  organizationsQuery,
  repositoriesQuery,
} from '@/integrations/studio-api'
import { ConnectGithub } from '../../../shared/connect-github'
import { reviewHurdleOf, SetupLink } from '../../../shared/setup-checklist'
import type { NothingReviewedProps } from './types'

/** Before the first review: GitHub is missing, a repository, what Whiskers runs on, or only a push. */
export function NothingReviewed({ title, subject, setup, waiting }: NothingReviewedProps) {
  const repositories = useQuery({ ...repositoriesQuery(), retry: false })
  const organizations = useQuery({ ...organizationsQuery(), retry: false })
  const reviewer = useQuery({ ...instanceReviewerQuery(), retry: false })
  const watched = repositories.data?.filter(({ isWatched }) => isWatched).length ?? 0
  const isOn = watched > 0
  if (repositories.isPending || (isOn ? reviewer.isPending : organizations.isPending)) return null
  if (!isOn && organizations.data?.length === 0) return <ConnectGithub subject={subject} />

  const on = `Reviews are on for ${countOf(watched, 'repository', 'repositories')}`
  const hurdle = isOn && reviewer.data ? reviewHurdleOf(reviewer.data) : null
  if (hurdle) {
    return (
      <EmptyState
        title={title}
        description={<CodeText>{`${on}, but none can run yet. ${hurdle.how}`}</CodeText>}
        action={
          <SetupLink link={hurdle.link} className={buttonVariants({ size: 'sm' })}>
            {hurdle.action}
          </SetupLink>
        }
      />
    )
  }

  return (
    <EmptyState
      title={title}
      description={isOn ? `${on}. ${waiting}` : setup}
      action={
        <Link
          to="/console/repositories"
          className={buttonVariants({ size: 'sm', variant: isOn ? 'outline' : 'default' })}
        >
          {isOn ? 'See repositories' : 'Choose repositories'}
        </Link>
      }
    />
  )
}
