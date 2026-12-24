import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import { INLINE_LINK } from '@/components/shared/text-link'
import { type LoadNoteProps, RETRY_LABEL } from './lib'

/** What part of a page did not load, or is still on its way, beside its ring and without a mouse. */
export function LoadNote({
  children,
  isPending = false,
  isStrip = false,
  onRetry,
  className,
}: LoadNoteProps) {
  return (
    <p
      className={cn(
        'm-0 flex items-start gap-2 text-muted-foreground text-ui',
        isStrip && 'border-border border-b px-gutter py-2.5',
        className,
      )}
    >
      <span className="flex h-lh shrink-0 items-center">
        <StateRing
          state={isPending ? 'running' : 'broken'}
          tone={isPending ? 'info' : 'warning'}
          size="sm"
        />
      </span>
      <span className="min-w-0 text-pretty">
        {children}
        {onRetry && (
          <>
            {' '}
            <button
              type="button"
              onClick={onRetry}
              className={cn(INLINE_LINK, 'tap-area ml-1 whitespace-nowrap font-medium')}
            >
              {RETRY_LABEL}
            </button>
          </>
        )}
      </span>
    </p>
  )
}
