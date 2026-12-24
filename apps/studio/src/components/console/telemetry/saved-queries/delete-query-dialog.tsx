import { ConfirmDialog } from '../../shared/confirm-dialog'
import type { DeleteQueryDialogProps } from './lib'

export function DeleteQueryDialog({
  saved,
  isOpen,
  onOpenChange,
  isPending,
  onDelete,
}: DeleteQueryDialogProps) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`Delete the query ${saved.name}?`}
      confirmLabel="Delete query"
      isPending={isPending}
      onConfirm={() => void onDelete(saved).then((isDone) => isDone && onOpenChange(false))}
    >
      {saved.isShared && saved.organization
        ? `Everyone in ${saved.organization} loses it too. This cannot be undone.`
        : 'Only the query goes; what it finds stays. This cannot be undone.'}
    </ConfirmDialog>
  )
}
