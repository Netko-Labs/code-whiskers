import { Prose } from '@/components/shared/prose'
import { StateRing } from '@/components/shared/status'
import { formatAge, formatDateTime } from '@/shared/format-date'
import { PersonAvatar } from '../../shared/console-ui'
import type { IssueActivityEntryProps } from '../lib'

/** Who did what, as on the overview: people carry their face, Whiskers the ring of what it saw. */
export function IssueActivityEntry({ view }: IssueActivityEntryProps) {
  const { who, image, ring, text, body, at } = view

  return (
    <li className="flex gap-3">
      {ring ? (
        <StateRing {...ring} label={undefined} size="lg" />
      ) : (
        <PersonAvatar name={who} image={image} size="sm" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-ui">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 break-words">
            <span className="font-medium text-foreground">{who}</span>{' '}
            <span className="text-muted-foreground">{text}</span>
          </span>
          <time
            dateTime={at.toISOString()}
            title={formatDateTime(at)}
            className="shrink-0 font-mono text-2xs text-muted-foreground tabular-nums"
          >
            {formatAge(at)}
          </time>
        </span>
        {body && <Prose className="break-words text-body">{body}</Prose>}
      </div>
    </li>
  )
}
