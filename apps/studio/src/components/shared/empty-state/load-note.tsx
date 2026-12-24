import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import { type LoadNoteProps, RETRY_LABEL } from './lib'

/** What part of a page did not load, or is still on its way, in one sentence and without a mouse. */
export function LoadNote({ children, isPending = false, onRetry, className }: LoadNoteProps) {
  return (
    <p className={cn('m-0 flex gap-2 text-muted-foreground text-ui', className)}>
      <StateRing
        state={isPending ? 'running' : 'broken'}
        tone={isPending ? 'info' : 'warning'}
        size="sm"
        className="mt-1"
      />
      <span className="min-w-0">
        {children}
        {onRetry && (
          <>
            {' '}
            <button
              type="button"
              onClick={onRetry}
              className="focus-ring rounded-sm font-medium text-foreground underline decoration-rule-strong underline-offset-4 transition-colors hover:decoration-foreground"
            >
              {RETRY_LABEL}
            </button>
          </>
        )}
      </span>
    </p>
  )
}
