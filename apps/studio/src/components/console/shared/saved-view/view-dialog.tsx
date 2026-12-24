import { FormDialog } from '../form-dialog'
import type { ViewDialogProps } from './lib'
import { ViewForm } from './view-form'

export function ViewDialog({
  isOpen,
  title,
  description,
  returnTo,
  onClose,
  ...form
}: ViewDialogProps) {
  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      returnTo={returnTo}
    >
      <ViewForm onClose={onClose} {...form} />
    </FormDialog>
  )
}
