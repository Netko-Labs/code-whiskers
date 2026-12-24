import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@code-whiskers/ui/components/alert-dialog'
import { ConfirmAnswer } from './confirm-answer'
import type { ConfirmDialogProps } from './lib'

/** Asked before anything that cannot be undone; it stays open until the answer is in. */
export function ConfirmDialog({
  isOpen,
  onOpenChange,
  title,
  children,
  cancelLabel = 'Keep it',
  isPending = false,
  ...answer
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{children}</AlertDialogDescription>
        </AlertDialogHeader>
        <ConfirmAnswer {...answer} cancelLabel={cancelLabel} isPending={isPending} />
      </AlertDialogContent>
    </AlertDialog>
  )
}
