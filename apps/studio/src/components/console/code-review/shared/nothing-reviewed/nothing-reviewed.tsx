import { buttonVariants } from '@code-whiskers/ui/components/button'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { countOf } from '@/components/shared/stats'
import { organizationsQuery, repositoriesQuery } from '@/integrations/studio-api'
import { ConnectGithub } from '../../../shared/connect-github'
import type { NothingReviewedProps } from './types'

/** Before the first review: what is missing is GitHub, a repository, or only a pull request. */
export function NothingReviewed({ title, subject, setup, waiting }: NothingReviewedProps) {
  const repositories = useQuery({ ...repositoriesQuery(), retry: false })
  const organizations = useQuery({ ...organizationsQuery(), retry: false })
  const watched = repositories.data?.filter(({ isWatched }) => isWatched).length ?? 0
  const isOn = watched > 0
  if (repositories.isPending || (!isOn && organizations.isPending)) return null
  if (!isOn && organizations.data?.length === 0) return <ConnectGithub subject={subject} />

  return (
    <EmptyState
      title={title}
      description={
        isOn
          ? `Reviews are on for ${countOf(watched, 'repository', 'repositories')}. ${waiting}`
          : setup
      }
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
