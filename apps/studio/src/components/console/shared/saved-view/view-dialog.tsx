import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@code-whiskers/ui/components/dialog'
import type { ViewDialogProps } from './lib'
import { ViewForm } from './view-form'

/** The form mounts with the dialog, so every opening starts from `initial`. */
export function ViewDialog({ isOpen, title, description, onClose, ...form }: ViewDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <ViewForm onClose={onClose} {...form} />
      </DialogContent>
    </Dialog>
  )
}
