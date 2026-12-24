import {
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@code-whiskers/ui/components/alert-dialog'
import { ConfirmAnswer } from './confirm-answer'
import type { ConfirmQuestionProps } from './lib'

/** The words of the dialog, the same whoever opened it. */
export function ConfirmQuestion({
  title,
  children,
  evidence,
  isDestructive = true,
  isPending = false,
  ...answer
}: ConfirmQuestionProps) {
  return (
    <AlertDialogContent>
      <AlertDialogHeader className="place-items-start text-left">
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{children}</AlertDialogDescription>
      </AlertDialogHeader>
      {evidence}
      <ConfirmAnswer {...answer} isDestructive={isDestructive} isPending={isPending} />
    </AlertDialogContent>
  )
}
