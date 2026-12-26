import { type NotePlaceProps, placeOf } from './lib'

export function NotePlace({ note }: NotePlaceProps) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 text-2xs text-muted-foreground">
      {placeOf(note)}
      {note.paths.map((path) => (
        <code key={path} className="wrap-anywhere font-mono text-body">
          {path}
        </code>
      ))}
    </span>
  )
}
