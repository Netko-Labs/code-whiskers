import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { useBackToField } from '@/shared/dom-events'
import { LeaveGuard } from '../leave-guard'
import type { SaveBarProps } from './lib'

/** Shows up with the first change, stays in view until it is saved or dropped, and guards it. */
export function SaveBar({
  isPending,
  error,
  warning,
  saveLabel = 'Save',
  onSave,
  onReset,
}: SaveBarProps) {
  const ref = useBackToField()

  return (
    <div
      ref={ref}
      className="-mt-px sticky bottom-0 z-10 flex animate-enter-up flex-wrap items-center justify-end gap-x-2 gap-y-2 border-border border-t bg-background py-3"
    >
      <p
        role={error ? 'alert' : 'status'}
        className={cn(
          'm-0 min-w-48 flex-1 text-pretty text-2xs',
          (error || warning) && 'max-sm:basis-full',
          error
            ? 'text-severity-error-ink'
            : warning
              ? 'text-severity-warning-ink'
              : 'text-muted-foreground',
        )}
      >
        {error ?? warning ?? 'Not saved yet'}
      </p>
      <Button size="sm" variant="ghost" disabled={isPending} onClick={onReset}>
        Discard
      </Button>
      <Button size="sm" disabled={!!error || isPending} onClick={onSave}>
        {isPending ? 'Saving…' : saveLabel}
      </Button>
      <LeaveGuard isDirty={!isPending}>What was saved before still applies.</LeaveGuard>
    </div>
  )
}
