import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead, DataRowMeta, DataRowText } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { FACT_DOT } from '@/shared/facts'
import { formatAge, formatDateTime } from '@/shared/format-date'
import { roundRing } from '../../../shared/ring-state'
import { shortSha } from '../../shared/review-model'
import { type RoundRowProps, roundFacts } from '../lib'

/** What one push came to. One nobody read is a line without a second. */
export function RoundRow({ line, isSelected, isStanding }: RoundRowProps) {
  const { review, round } = line
  const { label, ...ring } = roundRing(review, !isStanding)
  const at = review.completedAt ?? review.createdAt
  const sha = <span className="font-mono font-normal text-xs">{shortSha(review.headSha)}</span>
  const isRead = review.status === 'completed'
  const outcome = [label, roundFacts(line)].filter(Boolean).join(FACT_DOT)

  return (
    <DataRow
      density="auto"
      isSelected={isSelected}
      render={
        <Link
          to="/console/reviews/$reviewId"
          params={{ reviewId: review.id }}
          title={isRead ? undefined : (review.summary ?? undefined)}
        />
      }
    >
      <DataRowLead>
        <StateRing {...ring} />
      </DataRowLead>
      {isRead ? (
        <DataRowText
          title={
            <>
              {round === null ? 'Docs only' : `Round ${round}`}{' '}
              <span className="text-muted-foreground">{sha}</span>
            </>
          }
          description={outcome}
        />
      ) : (
        <DataRowText
          title={
            <span className="font-normal text-muted-foreground">
              {label} {sha}
            </span>
          }
        />
      )}
      <DataRowMeta>
        <time dateTime={at.toISOString()} title={formatDateTime(at)}>
          {formatAge(at)}
        </time>
      </DataRowMeta>
    </DataRow>
  )
}
