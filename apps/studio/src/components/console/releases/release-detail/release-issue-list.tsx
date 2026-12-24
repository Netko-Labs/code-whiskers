import { DataList, DataListFooter } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { countOf, formatInteger } from '@/components/shared/stats'
import {
  ISSUE_LISTS,
  issueTotalsOf,
  type ReleaseIssueListProps,
  totalsLabel,
  useReleaseIssues,
} from './lib'
import { ReleaseIssueRow } from './release-issue-row'

export function ReleaseIssueList({ detail, list }: ReleaseIssueListProps) {
  const issues = useReleaseIssues(detail, list)
  const { title } = ISSUE_LISTS[list]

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
