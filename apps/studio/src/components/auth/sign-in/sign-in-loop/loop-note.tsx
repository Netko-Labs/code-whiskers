import { cn } from '@code-whiskers/ui/lib/utils'
import { CORNERS, type LoopNoteProps, noteDelay, noteStyle } from './lib'

/** Beside the ring where there is room for it, a row of the list under it where there is not. */
export function LoopNote({ note, order }: LoopNoteProps) {
  const isRight = CORNERS[note.corner].x === 1

  return (
    <li
      style={{ ...noteStyle(note.corner), ...noteDelay(order) }}
      className={cn(
        'grid animate-enter grid-cols-[5rem_1fr] items-baseline whitespace-nowrap',
        '@2xl:absolute @2xl:top-(--note-y) @2xl:flex @2xl:-translate-y-1/2 @2xl:flex-col',
        isRight
          ? '@2xl:left-(--note-x) @2xl:items-start @2xl:pl-3'
          : '@2xl:right-(--note-x) @2xl:items-end @2xl:pr-3',
      )}
    >
      <span className="text-ink-muted text-xs">{note.label}</span>
      <span className="font-semibold text-[15px] text-ink-text leading-6 @2xl:text-title">
        {note.title}
      </span>
      <span className="col-start-2 font-mono text-ink-muted text-xs">
        {note.place ? <span className="text-ink-text">{note.place} </span> : null}
        {note.evidence}
      </span>
    </li>
  )
}
