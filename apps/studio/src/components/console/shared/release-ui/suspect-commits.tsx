import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { cn } from '@code-whiskers/ui/lib/utils'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { DataList } from '@/components/shared/data-list'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { QUIET_LINK } from '@/components/shared/text-link'
import { whiskersSuspectCommitsQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../failed-reads'
import { shortRelease } from '../issue-lifecycle'
import { CommitRow } from './commit-row'
import { COMMIT_STATUS_NOTES, type SuspectCommitsProps } from './lib'

const NOTE = 'm-0 text-pretty text-muted-foreground text-ui'

/** Commits of the issue's first release that changed a file its stack runs through. */
export function SuspectCommits({ issueId, projectId }: SuspectCommitsProps) {
  const { data, isPending, isLoadingError } = useQuery({
    ...whiskersSuspectCommitsQuery(issueId),
    retry: false,
  })
  const retry = useRetryFailed()

  return (
    <Section
      title="Suspect commits"
      actions={
        data?.version && (
          <Link
            to="/console/releases/$version"
            params={{ version: data.version }}
            search={{ project: projectId }}
            title={data.version}
            className={cn(
              QUIET_LINK,
              'tap-room max-w-44 truncate font-mono text-2xs text-muted-foreground',
            )}
          >
            {shortRelease(data.version)}
          </Link>
        )
      }
    >
      {isPending && <Skeleton className="h-10 w-full" />}
      {isLoadingError && <LoadNote onRetry={retry}>The release’s commits did not load.</LoadNote>}
      {data && !data.version && (
        <p className={NOTE}>Its events carry no release; set release in Sentry.init.</p>
      )}
      {!!data?.commits.length && (
        <DataList label="Suspect commits" isInset>
          {data.commits.map((commit) => (
            <CommitRow key={commit.sha} commit={commit} repository={data.repository}>
              <span title={commit.matchedFiles.join('\n')}>
                touched{' '}
                <span className="font-mono">{commit.matchedFiles[0]?.split('/').at(-1)}</span>
                {commit.matchedFiles.length > 1 && ` +${commit.matchedFiles.length - 1}`}
              </span>
            </CommitRow>
          ))}
        </DataList>
      )}
      {data?.version && data.commits.length === 0 && (
        <p className={NOTE}>
          {data.commitStatus && data.commitStatus !== 'synced'
            ? COMMIT_STATUS_NOTES[data.commitStatus]
            : `No commit in ${shortRelease(data.version)} changed a file its stack names.`}
        </p>
      )}
    </Section>
  )
}
