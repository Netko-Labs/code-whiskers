import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { CodeText } from '@/components/shared/prose'
import { QUIET_LINK } from '@/components/shared/text-link'
import { firstShown, ShowMore } from '../../shared/show-more'
import { NOTES_SHOWN, type NoteListProps, noteQuery } from './lib'

/** Team notes in two lines each; every one leads to itself in Memory. */
export function NoteList({ notes }: NoteListProps) {
  const [isWhole, setWhole] = useState(false)
  const shown = isWhole ? notes : notes.slice(0, firstShown(notes.length, NOTES_SHOWN))

  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0 pointer-coarse:gap-5">
        {shown.map(({ kind, body }) => (
          <li key={`${kind}:${body}`} className="text-ui">
            <Link
              to="/console/memory"
              search={{ q: noteQuery(body) }}
              title={body}
              className={cn(QUIET_LINK, 'block max-w-[72ch] text-body')}
            >
              <span className="line-clamp-2">
                <CodeText>{body}</CodeText>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <ShowMore count={notes.length - shown.length} what="more" onShow={() => setWhole(true)} />
    </>
  )
}
