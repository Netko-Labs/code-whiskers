import { buttonVariants } from '@code-whiskers/ui/components/button'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { CodeText } from '@/components/shared/prose'
import { instanceQuery, instanceReviewerQuery } from '@/integrations/studio-api'
import { appHurdleOf, SetupLink } from '../setup-checklist'
import type { ConnectGithubProps } from './types'

/** For what belongs to an organization, while there is none: organizations come from GitHub. */
export function ConnectGithub({ subject }: ConnectGithubProps) {
  const { data: instance } = useQuery({ ...instanceQuery(), retry: false })
  const reviewer = useQuery({ ...instanceReviewerQuery(), retry: false })
  const hurdle = appHurdleOf(reviewer.data)
  // An instance without an App of its own still has a link, to the App of that name.
  const installUrl = reviewer.isPending ? undefined : instance?.githubApp.installUrl
  const title = 'Connect GitHub first'
  const reason = `${subject} belong to an organization.`
  const button = buttonVariants({ size: 'sm' })

  if (hurdle) {
    return (
      <EmptyState
        title={title}
        description={<CodeText>{`${reason} ${hurdle.how}`}</CodeText>}
        action={
          <SetupLink link={hurdle.link} className={button}>
            {hurdle.action}
          </SetupLink>
        }
      />
    )
  }

  return (
    <EmptyState
      title={title}
      description={`${reason} Install the GitHub App on one, then come back here.`}
      action={
        installUrl ? (
          <a href={installUrl} target="_blank" rel="noreferrer" className={button}>
            Connect GitHub
          </a>
        ) : (
          <Link to="/console/settings/github" className={button}>
            Connect GitHub
          </Link>
        )
      }
      secondary={
        installUrl && (
          <Link
            to="/console/settings/github"
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            Installed already? Sync it
          </Link>
        )
      }
    />
  )
}
