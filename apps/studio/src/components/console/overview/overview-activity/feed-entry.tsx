import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { DataRow, DataRowLead, DataRowMeta, DataRowText } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { formatAge } from '@/shared/format-date'
import { PersonAvatar } from '../../shared/console-ui'
import type { FeedEntryProps, FeedLink } from '../lib'

function rowLink(link: FeedLink | null) {
  if (link?.kind === 'issue') {
    return <Link to="/console/issues/$issueId" params={{ issueId: link.issueId }} />
  }
  return link ? (
    <Link to="/console/reviews/$reviewId" params={{ reviewId: link.reviewId }} />
  ) : undefined
}

/** People carry their face; whiskers' own lines lead with the ring of what it did. */
export function FeedEntry({ entry, isFresh }: FeedEntryProps) {
  const { person, ring, verb, reference } = entry

  return (
    <DataRow render={rowLink(entry.link)} className={cn(isFresh && 'animate-highlight')}>
      <DataRowLead className="w-5">
        {person ? (
          <PersonAvatar name={person.name} image={person.image} className="size-5 text-[8px]" />
        ) : (
          ring && <StateRing {...ring} label="Whiskers" size="lg" />
        )}
      </DataRowLead>
      <DataRowText
        title={
          <>
            {person && `${person.name} `}
            <span className={cn(person && 'font-normal text-muted-foreground')}>{verb}</span>
            {reference && (
              <span className="font-mono font-normal text-muted-foreground text-xs">
                {' '}
                {reference}
              </span>
            )}
          </>
        }
        description={entry.subject}
      />
      <DataRowMeta>{formatAge(entry.at)}</DataRowMeta>
    </DataRow>
  )
}
