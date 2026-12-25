import { AlertDialog, AlertDialogTrigger } from '@code-whiskers/ui/components/alert-dialog'
import { useRef, useState } from 'react'
import { useFocusAround } from '@/shared/dom-events'
import { ConfirmQuestion } from './confirm-question'
import type { ConfirmActionProps } from './lib'

/** A button that asks first. What it does shows at once, so the dialog closes with the answer. */
export function ConfirmAction({ trigger, onConfirm, ...question }: ConfirmActionProps) {
  const [isOpen, setOpen] = useState(false)
  const asker = useRef<HTMLButtonElement>(null)
  const leaveFocusAround = useFocusAround()

  return (
    <AlertDialog open={isOpen} onOpenChange={setOpen}>
      <AlertDialogTrigger ref={asker} render={trigger} />
      <ConfirmQuestion
        {...question}
        onConfirm={() => {
          leaveFocusAround(asker.current)
          setOpen(false)
          onConfirm()
        }}
      />
    </AlertDialog>
  )
}
