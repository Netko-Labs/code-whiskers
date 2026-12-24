import { cn } from '@code-whiskers/ui/lib/utils'
import { StateRing } from '@/components/shared/status'
import { type LoadNoteProps, RETRY_LABEL } from './lib'

/** What part of a page did not load, or is still on its way, beside its ring and without a mouse. */
export function LoadNote({ children, isPending = false, onRetry, className }: LoadNoteProps) {
  return (
    <p className={cn('m-0 flex items-start gap-2 text-muted-foreground text-ui', className)}>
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
              className="focus-ring ml-1 whitespace-nowrap rounded-sm font-medium text-foreground underline decoration-rule-strong underline-offset-4 transition-colors hover:decoration-foreground"
            >
              {RETRY_LABEL}
            </button>
          </>
        )}
      </span>
    </p>
  )
}
