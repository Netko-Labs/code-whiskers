import { ConfirmDialog } from '../confirm-dialog'
import { type LeaveGuardProps, useLeaveQuestion } from './lib'

/** Beside a form whose draft lives in the page: asks before a way out drops it. */
export function LeaveGuard({ isDirty, children }: LeaveGuardProps) {
  const { isAsked, stay, leave } = useLeaveQuestion(isDirty)

  return (
    <ConfirmDialog
      isOpen={isAsked}
      onOpenChange={(isOpen) => {
        if (!isOpen) stay()
      }}
      title="Leave without saving?"
      confirmLabel="Discard changes"
      cancelLabel="Keep editing"
      onConfirm={leave}
    >
      {children}
    </ConfirmDialog>
  )
}
