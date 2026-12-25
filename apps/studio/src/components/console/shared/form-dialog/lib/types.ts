import type { ReactNode, RefObject } from 'react'

export type FormDialogProps = {
  isOpen: boolean
  onClose: () => void
  /** "New note", "Edit #ops": the thing, not the act of saving it. */
  title: string
  description?: ReactNode
  /**
   * Has the focus afterwards when the button that opened it left with the empty page. `false` where
   * another dialog takes over: moving the focus then would take it out of that one.
   */
  returnTo?: RefObject<HTMLElement | null> | false
  children: ReactNode
}

export type FormDialogFooterProps = {
  submitLabel: string
  pendingLabel?: string
  isPending: boolean
  failure: string | null
}

export type DialogSubject<T> = {
  subject: T | null
  isOpen: boolean
  open: (subject: T) => void
  close: () => void
}
