import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@code-whiskers/ui/components/dialog'
import { DestinationForm } from './destination-form'
import type { DestinationDialogProps } from './lib'

export function DestinationDialog({
  state,
  installations,
  onOpenChange,
  onSaved,
}: DestinationDialogProps) {
  const { destination } = state
  return (
    <Dialog open={state.isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {destination ? `Edit ${destination.name}` : 'Add a destination'}
          </DialogTitle>
          <DialogDescription className="text-ui">
            {destination
              ? 'Rules that tell it keep doing so, under its new name or at its new address.'
              : 'A webhook URL is a credential: studio encrypts it and never shows it again.'}
          </DialogDescription>
        </DialogHeader>
        <DestinationForm
          destination={destination}
          installations={installations}
          onSaved={onSaved}
        />
      </DialogContent>
    </Dialog>
  )
}
