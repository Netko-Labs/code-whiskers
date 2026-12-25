import { AlertDialog } from '@code-whiskers/ui/components/alert-dialog'
import { useRef } from 'react'
import { useFocusAround } from '@/shared/dom-events'
import { ConfirmQuestion } from './confirm-question'
import type { ConfirmDialogProps } from './lib'

/** Asked before anything that cannot be undone; whoever opened it closes it once the answer is in. */
export function ConfirmDialog({
  isOpen,
  onOpenChange,
  onConfirm,
  ...question
}: ConfirmDialogProps) {
  const place = useRef<HTMLSpanElement>(null)
  const leaveFocusAround = useFocusAround()

  return (
    <>
      <span ref={place} hidden />
      <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
        <ConfirmQuestion
          {...question}
          onConfirm={() => {
            leaveFocusAround(place.current)
            onConfirm()
          }}
        />
      </AlertDialog>
    </>
  )
}
