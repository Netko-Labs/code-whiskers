import { Link } from '@tanstack/react-router'
import { DataList, DataRow, DataRowMeta } from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { formatAge } from '@/shared/format-date'
import type { RecentMatch, RecentMatchesProps } from './lib'

function subjectLink({ kind, ref }: RecentMatch) {
  if (kind === 'issue') return <Link to="/console/issues/$issueId" params={{ issueId: ref }} />
  if (kind === 'review') return <Link to="/console/reviews/$reviewId" params={{ reviewId: ref }} />
  return undefined
}

/** The last few things it would have told you: the quickest way to see a rule is too loud. */
export function RecentMatches({ matches }: RecentMatchesProps) {
  return (
    <DataList label="It would have told you about" isAnimated={false} isInset>
      {matches.map((match) => (
        <DataRow
          key={`${match.ref}-${match.at.getTime()}`}
          density="compact"
          render={subjectLink(match)}
          className="@max-2xl/list:min-h-row-compact @max-2xl/list:py-1"
        >
          <CodeText className="min-w-0 flex-1 truncate">{match.title}</CodeText>
          <DataRowMeta>{formatAge(match.at)}</DataRowMeta>
        </DataRow>
      ))}
    </DataList>
  )
}
