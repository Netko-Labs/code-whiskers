import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { DataListFooter } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { countOf } from '@/components/shared/stats'
import { shortRelease } from '../../shared/issue-lifecycle'
import { COMMIT_STATUS_NOTES, CommitRow } from '../../shared/release-ui'
import { commitPreviewOf, type ReleaseSectionProps, TEXT_LINK } from './lib'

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
              className={`${TEXT_LINK} font-mono text-foreground`}
            >
              {shortRelease(previousVersion)}
            </Link>
          )}
        </span>
      }
    >
      <ol className="m-0 flex list-none flex-col p-0">
        {shown.map((commit) => (
          <li key={commit.sha}>
            <CommitRow commit={commit} repository={repository}>
              {commit.suspectIssueIds.length > 0 && (
                <span className="font-medium text-severity-error-ink">
                  touches code {countOf(commit.suspectIssueIds.length, 'new issue')} runs through
                </span>
              )}
            </CommitRow>
          </li>
        ))}
      </ol>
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
          <a
            href={compareUrl}
            target="_blank"
            rel="noreferrer"
            className={`${TEXT_LINK} text-2xs text-muted-foreground hover:text-foreground`}
          >
            {detail.isCommitsTruncated ? 'See every commit on GitHub' : 'Compare on GitHub'} →
          </a>
        )}
      </div>
    </Section>
  )
}
