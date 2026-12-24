import { buttonVariants } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { useQuery } from '@tanstack/react-query'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { ExternalLink } from '@/components/shared/text-link'
import { instanceQuery } from '@/integrations/studio-api'
import { formatAgo } from '@/shared/format-date'
import { TopbarNote } from '../../console-topbar'
import { SettingsPage } from '../../shared/settings-ui'
import { useInstallations } from '../shared/installations'
import { ConnectedInstallations } from './connected-installations'
import { GithubActions } from './github-actions'
import { IgnoredInstallations } from './ignored-installations'
import { InstallationsSkeleton } from './installations-skeleton'
import { lastCheckOf, useInstallationDecision } from './lib'
import { WaitingInstallations } from './waiting-installations'

export function SettingsGithub() {
  const { approved, waiting, ignored, isLoading, isError, retry } = useInstallations()
  const decision = useInstallationDecision()
  const instance = useQuery({ ...instanceQuery(), retry: false })
  const app = instance.data?.githubApp
  const checkedAt = lastCheckOf(approved)
  const isEmpty = !isLoading && !isError && approved.length + waiting.length + ignored.length === 0

  return (
    <SettingsPage>
      <GithubActions
        installUrl={isEmpty ? undefined : app?.installUrl}
        isLoading={isLoading || instance.isPending}
      />
      {checkedAt && <TopbarNote>Synced {formatAgo(checkedAt)}</TopbarNote>}
      {isError ? (
        <ErrorState
          title="The connected accounts did not load"
          description="The server did not answer. Nothing changed on GitHub or here."
          onRetry={retry}
        />
      ) : isLoading ? (
        <InstallationsSkeleton />
      ) : isEmpty ? (
        <EmptyState
          title="The App is not installed anywhere"
          description="Install it on an organization or on your own account. Its repositories appear here, and their next pull requests get reviewed."
          action={
            app && (
              <a
                href={app.installUrl}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ size: 'sm' }))}
              >
                Install the GitHub App
              </a>
            )
          }
        />
      ) : (
        <>
          {waiting.length > 0 && (
            <WaitingInstallations installations={waiting} decision={decision} />
          )}
          {approved.length > 0 && (
            <ConnectedInstallations installations={approved} decision={decision} />
          )}
          {ignored.length > 0 && (
            <IgnoredInstallations installations={ignored} decision={decision} />
          )}
          {app && (
            <p className="m-0 text-2xs text-muted-foreground">
              <span className="font-mono">GITHUB_APP_SLUG</span> names the GitHub App this instance
              runs as:{' '}
              <ExternalLink href={app.url} className="font-mono">
                {app.slug}
              </ExternalLink>
            </p>
          )}
        </>
      )}
    </SettingsPage>
  )
}
