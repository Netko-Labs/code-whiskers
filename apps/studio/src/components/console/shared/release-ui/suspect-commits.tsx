import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { LoadNote } from '@/components/shared/empty-state'
import { Section } from '@/components/shared/page'
import { whiskersSuspectCommitsQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../failed-reads'
import { shortRelease } from '../issue-lifecycle'
import { CommitRow } from './commit-row'
import { COMMIT_LINK, COMMIT_STATUS_NOTES, type SuspectCommitsProps } from './lib'
import { ReleaseNote } from './release-note'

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
            className={`${COMMIT_LINK} max-w-44 truncate font-mono text-2xs text-muted-foreground`}
          >
            {shortRelease(data.version)}
          </Link>
        )
      }
      className="gap-1"
    >
      {isPending && <Skeleton className="h-10 w-full" />}
      {isLoadingError && <LoadNote onRetry={retry}>The release's commits did not load.</LoadNote>}
      {data && !data.version && (
        <ReleaseNote>Its events carry no release; set release in Sentry.init.</ReleaseNote>
      )}
      {data?.commits.map((commit) => (
        <div key={commit.sha} className="animate-enter-up border-rule-soft border-b last:border-0">
          <CommitRow commit={commit} repository={data.repository}>
            <span className="truncate font-mono text-faint" title={commit.matchedFiles.join('\n')}>
              touched {commit.matchedFiles[0]?.split('/').at(-1)}
              {commit.matchedFiles.length > 1 && ` +${commit.matchedFiles.length - 1}`}
            </span>
          </CommitRow>
        </div>
      ))}
      {data?.version && data.commits.length === 0 && (
        <ReleaseNote>
          {data.commitStatus && data.commitStatus !== 'synced'
            ? COMMIT_STATUS_NOTES[data.commitStatus]
            : `No commit in ${shortRelease(data.version)} changed a file its stack names.`}
        </ReleaseNote>
      )}
    </Section>
  )
}
