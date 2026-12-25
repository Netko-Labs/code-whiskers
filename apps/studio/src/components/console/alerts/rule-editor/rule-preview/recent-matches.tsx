import { Link } from '@tanstack/react-router'
import {
  DataList,
  DataListFooter,
  DataRow,
  DataRowMeta,
  DataRowText,
} from '@/components/shared/data-list'
import { CodeText } from '@/components/shared/prose'
import { formatAge } from '@/shared/format-date'
import { latestText, type RecentMatch, type RecentMatchesProps } from './lib'

function subjectLink({ kind, ref }: RecentMatch) {
  if (kind === 'issue') return <Link to="/console/issues/$issueId" params={{ issueId: ref }} />
  if (kind === 'review') return <Link to="/console/reviews/$reviewId" params={{ reviewId: ref }} />
  return undefined
}

/** The last few things it would have told you: the quickest way to see a rule is too loud. */
export function RecentMatches({ matches, total }: RecentMatchesProps) {
  const latest = latestText(matches.length, total)
  const isMixed = matches.some(({ isReturn }) => !isReturn)
  return (
    <div className="flex flex-col gap-2">
      <DataList label="It would have told you about" isAnimated={false} isInset>
        {matches.map((match) => (
          <DataRow
            key={`${match.ref}-${match.at.getTime()}`}
            density="compact"
            render={subjectLink(match)}
          >
            <DataRowText
              title={<CodeText>{match.title}</CodeText>}
              description={isMixed && match.isReturn && 'came back'}
            />
            <DataRowMeta>{formatAge(match.at)}</DataRowMeta>
          </DataRow>
        ))}
      </DataList>
      {latest && <DataListFooter isInset>{latest}</DataListFooter>}
    </div>
  )
}
