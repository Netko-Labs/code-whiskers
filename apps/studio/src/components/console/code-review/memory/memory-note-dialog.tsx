import { FormDialog } from '../../shared/form-dialog'
import type { MemoryNoteDialogProps } from './lib'
import { NoteForm } from './note-form'

export function MemoryNoteDialog({ dialog, state }: MemoryNoteDialogProps) {
  const { draft, isOpen, close, addButton } = dialog

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={close}
      title={draft?.id ? 'Edit note' : 'New note'}
      description="Whiskers reads the notes that apply to a pull request before it reviews it."
      returnTo={draft?.id ? undefined : addButton}
    >
      {draft && <NoteForm key={draft.id ?? 'new'} initial={draft} state={state} onDone={close} />}
    </FormDialog>
  )
}
