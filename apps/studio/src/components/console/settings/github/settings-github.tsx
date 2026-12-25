import { useQuery } from '@tanstack/react-query'
import { ErrorState } from '@/components/shared/empty-state'
import { ExternalLink } from '@/components/shared/text-link'
import { instanceQuery } from '@/integrations/studio-api'
import { formatAgo } from '@/shared/format-date'
import { TopbarActions, TopbarNote } from '../../console-topbar'
import { GithubActions } from '../../shared/github-sync'
import { SettingsPage } from '../../shared/settings-ui'
import { useInstallations } from '../shared/installations'
import { InstanceProblems } from '../shared/instance-problems'
import { ConnectedInstallations } from './connected-installations'
import { IgnoredInstallations } from './ignored-installations'
import { InstallationsSkeleton } from './installations-skeleton'
import { lastCheckOf, useInstallationDecision } from './lib'
import { NoInstallations } from './no-installations'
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
      <TopbarActions>
        <GithubActions
          syncTitle="Ask GitHub what the App can see now"
          addLabel="Add an account"
          addTitle="Install the GitHub App on another account or organization"
          installUrl={isEmpty ? undefined : app?.installUrl}
          isLoading={isLoading || instance.isPending}
        />
      </TopbarActions>
      {checkedAt && <TopbarNote>Synced {formatAgo(checkedAt)}</TopbarNote>}
      <InstanceProblems about="github" skeleton={<InstallationsSkeleton />}>
        {isError ? (
          <ErrorState
            title="The connected accounts did not load"
            description="The server did not answer. Nothing changed on GitHub or here."
            onRetry={retry}
          />
        ) : isLoading ? (
          <InstallationsSkeleton />
        ) : isEmpty ? (
          <NoInstallations installUrl={app?.installUrl} />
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
                <span className="font-mono">GITHUB_APP_SLUG</span> names the GitHub App this
                instance runs as:{' '}
                <ExternalLink href={app.url} className="font-mono">
                  {app.slug}
                </ExternalLink>
              </p>
            )}
          </>
        )}
      </InstanceProblems>
    </SettingsPage>
  )
}
