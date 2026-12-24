import { DataList, DataListFooter } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { countOf, formatInteger } from '@/components/shared/stats'
import {
  ISSUE_LISTS,
  issueTotalsOf,
  type ReleaseIssuesProps,
  totalsLabel,
  useReleaseIssues,
} from './lib'
import { ReleaseIssueRow } from './release-issue-row'

/** One of the three things a release did to the project's issues, loudest first. */
export function ReleaseIssues({ detail, list }: ReleaseIssuesProps) {
  const issues = useReleaseIssues(detail, list)
  const { title, empty } = ISSUE_LISTS[list]

  if (issues.total === 0) {
    return (
      <Section title={title}>
        <p className="m-0 text-muted-foreground text-ui">{empty}</p>
      </Section>
    )
  }
  return (
    <Section
      title={title}
      actions={
        <span className="text-2xs text-muted-foreground tabular-nums">
          {totalsLabel(issueTotalsOf(detail, list))}
        </span>
      }
    >
      <DataList label={title} isInset>
        {issues.rows.map((issue) => (
          <ReleaseIssueRow key={issue.id} issue={issue} />
        ))}
      </DataList>
      {issues.hasMore && (
        <DataListFooter
          isInset
          more={{
            noun: 'issues',
            isLoading: issues.isLoading,
            isError: issues.isError,
            onMore: issues.showMore,
          }}
        >
          {formatInteger(issues.rows.length)} of {countOf(issues.total, 'issue')}
        </DataListFooter>
      )}
    </Section>
  )
}
