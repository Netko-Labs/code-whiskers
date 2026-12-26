import { FormDialog } from '../../../shared/form-dialog'
import { DestinationForm } from './destination-form'
import type { DestinationDialogProps } from './lib'

export function DestinationDialog({
  dialog,
  installations,
  onSaved,
  returnTo = dialog.addButton,
}: DestinationDialogProps) {
  const { destination, isOpen, close } = dialog
  return (
    <FormDialog
      isOpen={isOpen}
      onClose={close}
      title={destination ? `Edit ${destination.name}` : 'New destination'}
      description={
        destination
          ? 'Rules that tell it keep doing so, under its new name or at its new address.'
          : 'A webhook URL is a credential: it is stored encrypted and never shown again.'
      }
      returnTo={destination ? undefined : returnTo}
    >
      <DestinationForm destination={destination} installations={installations} onSaved={onSaved} />
    </FormDialog>
  )
}
