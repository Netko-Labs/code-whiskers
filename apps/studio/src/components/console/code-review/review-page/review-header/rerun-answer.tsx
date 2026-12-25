import { CodeText } from '@/components/shared/prose'
import { StateRing } from '@/components/shared/status'
import type { RerunState } from '../lib'

/** What Whiskers answered to "Run again", in its own words. */
export function RerunAnswer({ note }: Pick<RerunState, 'note'>) {
  return (
    <span role="status" className="flex items-start gap-1.5 empty:hidden">
      {note && (
        <>
          <span className="flex h-lh shrink-0 items-center">
            <StateRing
              state={note.isRefused ? 'dashed' : 'running'}
              tone={note.isRefused ? 'warning' : 'info'}
              size="sm"
            />
          </span>
          <CodeText className="min-w-0">{note.text}</CodeText>
        </>
      )}
    </span>
  )
}
