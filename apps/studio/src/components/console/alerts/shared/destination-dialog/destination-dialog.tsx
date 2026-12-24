import { FormDialog } from '../../../shared/form-dialog'
import { DestinationForm } from './destination-form'
import type { DestinationDialogProps } from './lib'

export function DestinationDialog({ dialog, installations, onSaved }: DestinationDialogProps) {
  const { destination, isOpen, close, addButton } = dialog
  return (
    <FormDialog
      isOpen={isOpen}
      onClose={close}
      title={destination ? `Edit ${destination.name}` : 'New destination'}
      description={
        destination
          ? 'Rules that tell it keep doing so, under its new name or at its new address.'
          : 'A webhook URL is a credential: studio encrypts it and never shows it again.'
      }
      returnTo={destination ? undefined : addButton}
    >
      <DestinationForm destination={destination} installations={installations} onSaved={onSaved} />
    </FormDialog>
  )
}
