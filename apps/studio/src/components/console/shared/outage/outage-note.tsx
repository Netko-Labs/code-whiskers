import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import { type OutageNoteProps, useConnectionNote } from './lib'

/** Says that the servers are away, whichever page is open, unless the page says why itself. */
export function OutageNote({ isStrip = false }: OutageNoteProps) {
  const note = useConnectionNote()

  return (
    <div role="status" className={cn('min-w-0', isStrip ? 'shrink-0 md:hidden' : 'max-md:hidden')}>
      {note && (
        <p
          className={cn(
            'm-0 flex animate-enter items-center gap-2 text-muted-foreground text-xs',
            isStrip && 'justify-center border-border border-t bg-canvas px-gutter py-1.5',
            note.isReason && '[body:has([data-says-why])_&]:hidden',
          )}
        >
          <StateRing state={note.state} tone={note.tone} size="sm" />
          <span className="truncate">{note.text}</span>
        </p>
      )}
    </div>
  )
}
