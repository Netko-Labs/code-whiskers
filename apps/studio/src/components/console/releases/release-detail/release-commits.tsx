import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { DataList, DataListFooter } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { countOf } from '@/components/shared/stats'
import { ExternalLink, QUIET_LINK } from '@/components/shared/text-link'
import { shortRelease } from '../../shared/issue-lifecycle'
import { COMMIT_STATUS_NOTES, CommitRow } from '../../shared/release-ui'
import { commitPreviewOf, type ReleaseSectionProps } from './lib'

/** What went into it since the release before, each commit with its pull request and review. */
export function ReleaseCommits({ detail }: ReleaseSectionProps) {
  const [isExpanded, setExpanded] = useState(false)
  const { commits, commitStatus, previousVersion, release, repository, compareUrl } = detail
  const shown = isExpanded ? commits : commitPreviewOf(commits)
  const count = `${commits.length}${detail.isCommitsTruncated ? '+' : ''}`

  if (commits.length === 0) {
    return (
      <Section title="Commits">
        <p className="m-0 text-muted-foreground text-ui">
          {commitStatus === 'synced'
            ? 'No commit separates it from the release before.'
            : COMMIT_STATUS_NOTES[commitStatus]}
        </p>
      </Section>
    )
  }
  return (
    <Section
      title="Commits"
      actions={
        <span className="text-2xs text-muted-foreground tabular-nums">
          {count} {previousVersion ? 'since ' : commits.length === 1 ? 'commit' : 'commits'}
          {previousVersion && (
            <Link
              to="/console/releases/$version"
              params={{ version: previousVersion }}
              search={{ project: release.projectId }}
              className={`${QUIET_LINK} wrap-anywhere font-mono text-foreground`}
            >
              {shortRelease(previousVersion)}
            </Link>
          )}
        </span>
      }
    >
      <DataList label="Commits" isInset>
        {shown.map((commit) => (
          <CommitRow key={commit.sha} commit={commit} repository={repository}>
            {commit.suspectIssueIds.length > 0 && (
              <span className="font-medium text-severity-error-ink">
                in the stack of {countOf(commit.suspectIssueIds.length, 'new issue')}
              </span>
            )}
          </CommitRow>
        ))}
      </DataList>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 empty:hidden">
        {shown.length < commits.length && (
          <DataListFooter
            isInset
            more={{ noun: 'commits', label: 'Show more', onMore: () => setExpanded(true) }}
          >
            {shown.length} of {count} commits
          </DataListFooter>
        )}
        {compareUrl && (
          <ExternalLink
            href={compareUrl}
            className="text-2xs text-muted-foreground hover:text-foreground"
          >
            {detail.isCommitsTruncated ? 'See every commit on GitHub' : 'Compare on GitHub'}
          </ExternalLink>
        )}
      </div>
    </Section>
  )
}
