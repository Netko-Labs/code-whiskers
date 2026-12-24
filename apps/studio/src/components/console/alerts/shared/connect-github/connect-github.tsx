import { buttonVariants } from '@code-whiskers/ui/components/button'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { EmptyState } from '@/components/shared/empty-state'
import { instanceQuery } from '@/integrations/studio-api'
import type { ConnectGithubProps } from './types'

/** Rules and destinations belong to an organization, and organizations come from GitHub. */
export function ConnectGithub({ subject }: ConnectGithubProps) {
  const { data: instance } = useQuery({ ...instanceQuery(), retry: false })
  const installUrl = instance?.githubApp.installUrl
  const button = buttonVariants({ size: 'sm' })

  return (
    <EmptyState
      title="Connect GitHub first"
      description={`${subject} belong to an organization. Install the GitHub App on one, then come back here.`}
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
            className="text-muted-foreground text-ui underline-offset-4 hover:text-foreground hover:underline"
          >
            Installed already? Sync it
          </Link>
        )
      }
    />
  )
}
