import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@code-whiskers/ui/components/dialog'
import type { MemoryNoteDialogProps } from './lib'
import { NoteForm } from './note-form'

/** A press outside does not close it: it would take what was typed along. */
export function MemoryNoteDialog({ dialog, state }: MemoryNoteDialogProps) {
  const { draft, isOpen, close, returnTo } = dialog

  return (
    <Dialog open={isOpen} disablePointerDismissal onOpenChange={(next) => !next && close()}>
      <DialogContent
        finalFocus={returnTo}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto pb-0 sm:max-w-[520px]"
      >
        <DialogHeader>
          <DialogTitle>{draft?.id ? 'Edit note' : 'Add a note'}</DialogTitle>
          <DialogDescription>
            Whiskers reads the notes that apply to a pull request before it reviews it.
          </DialogDescription>
        </DialogHeader>
        {draft && <NoteForm key={draft.id ?? 'new'} initial={draft} state={state} onDone={close} />}
      </DialogContent>
    </Dialog>
  )
}
