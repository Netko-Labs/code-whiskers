import { useRef, useState } from 'react'
import type { NoteDialogState } from '../types'

const CLOSED = { draft: null, isOpen: false }

/** The draft outlives the closing, or the dialog would fold up while it fades. */
export function useNoteDialog(): NoteDialogState {
  const addButton = useRef<HTMLButtonElement>(null)
  const [state, setState] = useState<Pick<NoteDialogState, 'draft' | 'isOpen'>>(CLOSED)

  return {
    ...state,
    addButton,
    open: (draft) => setState({ draft, isOpen: true }),
    close: () => setState(({ draft }) => ({ draft, isOpen: false })),
    // The first note takes the button that opened the dialog with it; the top bar has one by then.
    returnTo: () => (state.draft?.id ? true : (addButton.current ?? true)),
  }
}
