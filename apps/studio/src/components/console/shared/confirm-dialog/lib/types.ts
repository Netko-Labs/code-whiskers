import type { ReactElement, ReactNode } from 'react'

export type ConfirmAnswerProps = {
  /** What it does, as a verb: "Delete rule". */
  confirmLabel: string
  /** The way back, where "Keep it" would not say what is kept. */
  cancelLabel?: string
  /** For what takes a team's data with it: this has to be typed before it can be confirmed. */
  typed?: string
  isDestructive: boolean
  isPending: boolean
  onConfirm: () => void
}

export type ConfirmQuestionProps = Omit<ConfirmAnswerProps, 'isDestructive' | 'isPending'> & {
  /** A question that names the thing: `Delete the browser key?` */
  title: string
  /** What stops working, and whether it can be taken back. */
  children: ReactNode
  /** Under the words: what else it takes along, by name. */
  evidence?: ReactNode
  /** Off for what reaches other people but takes nothing away. */
  isDestructive?: boolean
  isPending?: boolean
}

export type ConfirmDialogProps = ConfirmQuestionProps & {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}

export type ConfirmActionProps = Omit<ConfirmQuestionProps, 'isPending'> & {
  /** The button that asks, as an element: the dialog opens from it. */
  trigger: ReactElement
}
