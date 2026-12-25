import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@code-whiskers/ui/components/dialog'
import type { FormDialogProps } from './lib'

/**
 * Where one thing is made, named or changed. The form mounts with it, so every opening starts fresh,
 * and a press outside does not close it: it would take what was typed along.
 */
export function FormDialog({
  isOpen,
  onClose,
  title,
  description,
  returnTo,
  children,
}: FormDialogProps) {
  return (
    <Dialog open={isOpen} disablePointerDismissal onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        finalFocus={() => (returnTo === false ? false : (returnTo?.current ?? true))}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto pb-0 sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}
