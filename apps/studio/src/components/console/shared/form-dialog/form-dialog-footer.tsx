import { Button } from '@code-whiskers/ui/components/button'
import { DialogClose, DialogFooter } from '@code-whiskers/ui/components/dialog'
import type { FormDialogFooterProps } from './lib'

/** What went wrong stands beside the button that was pressed: a toast would be behind the dialog. */
export function FormDialogFooter({
  submitLabel,
  pendingLabel = 'Saving…',
  isPending,
  failure,
}: FormDialogFooterProps) {
  return (
    <DialogFooter className="sticky bottom-0 mb-0 bg-linear-to-b bg-popover from-muted/50 to-muted/50">
      {failure && (
        <p
          role="alert"
          className="m-0 min-w-0 flex-1 animate-enter text-pretty text-2xs text-severity-error-ink max-sm:basis-full"
        >
          {failure}
        </p>
      )}
      <DialogClose render={<Button type="button" size="sm" variant="outline" />}>
        Cancel
      </DialogClose>
      <Button type="submit" size="sm" disabled={isPending}>
        {isPending ? pendingLabel : submitLabel}
      </Button>
    </DialogFooter>
  )
}
