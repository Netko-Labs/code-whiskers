import { cn } from '@code-whiskers/ui/lib/utils'
import { IconChevronLeft } from '@tabler/icons-react'
import { type SplitCoverProps, useCoverFocus } from '../lib'

/** One at a time: the detail covers the list, which stays mounted so its scroll survives. */
export function SplitCover({
  list,
  detail,
  onBack,
  backLabel,
  backActions,
  className,
}: SplitCoverProps) {
  const { listRef, backRef, rememberRow } = useCoverFocus(!!detail)

  return (
    <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col', className)}>
      <div
        ref={listRef}
        tabIndex={-1}
        onClickCapture={rememberRow}
        className={cn('flex min-h-0 flex-1 flex-col outline-none', detail && 'hidden')}
      >
        {list}
      </div>
      {detail && (
        <div className="flex min-h-0 flex-1 animate-enter-right flex-col">
          {onBack && (
            <div className="flex h-10 shrink-0 items-center justify-between border-border border-b pr-1">
              <button
                ref={backRef}
                type="button"
                onClick={onBack}
                className="focus-ring-inset flex h-full items-center gap-1 px-3 font-medium text-muted-foreground text-ui"
              >
                <IconChevronLeft className="size-4" stroke={1.75} />
                {backLabel ? (
                  <span>
                    <span className="sr-only">Back to </span>
                    {backLabel}
                  </span>
                ) : (
                  'Back'
                )}
              </button>
              {backActions}
            </div>
          )}
          {detail}
        </div>
      )}
    </div>
  )
}
