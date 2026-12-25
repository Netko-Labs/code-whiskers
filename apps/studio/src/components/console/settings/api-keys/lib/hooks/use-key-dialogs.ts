import { useRef, useState } from 'react'
import { useDialogSubject } from '../../../../shared/form-dialog'
import type { CreatedSecret, KeyDialogs } from '../types'

/** Naming a key, then copying it: the second dialog takes over from the first. */
export function useKeyDialogs(): KeyDialogs {
  const addButton = useRef<HTMLButtonElement>(null)
  const [isNaming, setNaming] = useState(false)
  const secret = useDialogSubject<CreatedSecret>()

  return {
    addButton,
    isNaming,
    returnTo: secret.isOpen ? false : addButton,
    name: () => setNaming(true),
    cancel: () => setNaming(false),
    show: (created) => {
      setNaming(false)
      secret.open(created)
    },
    secret,
  }
}
