import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead, DataRowMeta, DataRowText } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { FACT_DOT } from '@/shared/facts'
import { formatAge } from '@/shared/format-date'
import { PersonAvatar } from '../../shared/console-ui'
import { logPatternSearch } from '../../telemetry'
import type { FeedEntryProps, FeedLink } from '../lib'

function rowLink(link: FeedLink | null) {
  if (link?.kind === 'issue') {
    return <Link to="/console/issues/$issueId" params={{ issueId: link.issueId }} />
  }
  if (link?.kind === 'logs') {
    return <Link to="/console/live-logs" search={logPatternSearch(link.pattern)} />
  }
  return link ? (
    <Link to="/console/reviews/$reviewId" params={{ reviewId: link.reviewId }} />
  ) : undefined
}

/** People carry their face; whiskers' own lines lead with the ring of what it did. */
export function FeedEntry({ entry, isFresh }: FeedEntryProps) {
  const { person, ring, verb, reference, place } = entry

  return (
    <DataRow render={rowLink(entry.link)} className={cn(isFresh && 'animate-highlight')}>
      <DataRowLead className="w-5">
        {person ? (
          <PersonAvatar name={person.name} image={person.image} size="sm" />
        ) : (
          ring && <StateRing {...ring} label="Whiskers" size="lg" />
        )}
      </DataRowLead>
      <DataRowText
        title={
          <>
            {person && (
              <>
                <bdi className="inline-block max-w-48 truncate align-bottom">
                  {person.name}
                </bdi>{' '}
              </>
            )}
            <span className={cn(person && 'font-normal text-muted-foreground')}>{verb}</span>
            {reference && (
              <span className="font-mono font-normal text-muted-foreground text-xs">
                {' '}
                {reference}
              </span>
            )}
          </>
        }
        description={
          <span className="flex">
            {place && (
              <>
                <span className="max-w-1/2 shrink-0 truncate">{place}</span>
                <span className="shrink-0 whitespace-pre">{FACT_DOT}</span>
              </>
            )}
            <span dir="auto" className="min-w-0 truncate">
              {entry.subject}
            </span>
          </span>
        }
      />
      <DataRowMeta>{formatAge(entry.at)}</DataRowMeta>
    </DataRow>
  )
}
