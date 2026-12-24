import { useRef } from 'react'
import { useDialogSubject } from '../../../../shared/form-dialog'
import type { NoteDialogState, NoteDraft } from '../types'

export function useNoteDialog(): NoteDialogState {
  const addButton = useRef<HTMLButtonElement>(null)
  const { subject: draft, ...dialog } = useDialogSubject<NoteDraft>()
  return { ...dialog, draft, addButton }
}
