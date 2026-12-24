import { useState } from 'react'
import type { DialogSubject } from '../types'

/** What a dialog is about outlives its closing, or its words would change while it fades. */
export function useDialogSubject<T>(): DialogSubject<T> {
  const [state, setState] = useState<Pick<DialogSubject<T>, 'subject' | 'isOpen'>>({
    subject: null,
    isOpen: false,
  })

  return {
    ...state,
    open: (subject) => setState({ subject, isOpen: true }),
    close: () => setState(({ subject }) => ({ subject, isOpen: false })),
  }
}
