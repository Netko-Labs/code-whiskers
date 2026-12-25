import { cn } from '@code-whiskers/ui/lib/utils'
import { INLINE_LINK } from '@/components/shared/text-link'
import { useFocusAround } from '@/shared/dom-events'
import type { QuietNoteProps } from './lib'

/** Leaves with the press that answers it, so it hands the focus to the row it stands in. */
export function QuietNote({ quiet: { sentence, watchAny } }: QuietNoteProps) {
  const leaveFocusAround = useFocusAround()
  return (
    <p className="wrap-anywhere m-0 text-pretty text-2xs text-severity-warning-ink">
      {sentence}
      {watchAny && (
        <>
          {' '}
          <button
            type="button"
            onClick={({ currentTarget }) => {
              leaveFocusAround(currentTarget)
              watchAny()
            }}
            className={cn(INLINE_LINK, 'tap-area whitespace-nowrap font-medium')}
          >
            Watch any environment
          </button>
        </>
      )}
    </p>
  )
}
