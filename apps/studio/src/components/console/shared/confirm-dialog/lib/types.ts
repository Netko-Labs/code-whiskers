import type { ReactNode } from 'react'

export type ConfirmAnswerProps = {
  confirmLabel: string
  cancelLabel: string
  /** For what takes a team's data with it: this has to be typed before it can be confirmed. */
  typed?: string
  isPending: boolean
  onConfirm: () => void
}

export type ConfirmDialogProps = Omit<ConfirmAnswerProps, 'cancelLabel' | 'isPending'> & {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** A question that names the thing: `Delete the browser key?` */
  title: string
  /** What stops working, and whether it can be taken back. */
  children: ReactNode
  cancelLabel?: string
  isPending?: boolean
}
