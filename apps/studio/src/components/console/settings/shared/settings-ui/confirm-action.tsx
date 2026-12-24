import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@code-whiskers/ui/components/alert-dialog'
import { useEffect, useRef } from 'react'
import { type ConfirmActionProps, focusableAround } from './lib'

/** For what reaches other people or cannot be undone: says what will happen, then asks. */
export function ConfirmAction({
  trigger,
  title,
  description,
  confirmLabel,
  isDestructive = false,
  onConfirm,
}: ConfirmActionProps) {
  const asker = useRef<HTMLButtonElement>(null)
  const around = useRef<HTMLElement[]>([])

  // Saying yes often takes away the row that asked, and the keyboard would start over at the top.
  useEffect(
    () => () => {
      if (document.activeElement !== document.body) return
      around.current.find((place) => place.isConnected)?.focus()
    },
    [],
  )

  return (
    <AlertDialog>
      <AlertDialogTrigger ref={asker} render={trigger} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">Cancel</AlertDialogCancel>
          <AlertDialogCancel
            size="sm"
            variant={isDestructive ? 'destructive' : 'default'}
            onClick={() => {
              around.current = focusableAround(asker.current)
              onConfirm()
            }}
          >
            {confirmLabel}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
