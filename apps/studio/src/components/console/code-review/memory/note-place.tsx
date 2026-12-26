import { PathText } from '../../shared/file-path'
import { type NotePlaceProps, placeOf } from './lib'

export function NotePlace({ note }: NotePlaceProps) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 text-2xs text-muted-foreground">
      {placeOf(note)}
      {[...new Set(note.paths)].map((path) => (
        <code key={path} className="font-mono text-body">
          <PathText path={path} />
        </code>
      ))}
    </span>
  )
}
