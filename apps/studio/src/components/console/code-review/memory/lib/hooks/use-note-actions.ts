import { useMutation } from '@tanstack/react-query'
import { deleteMemoryNote, updateMemoryNote } from '@/integrations/studio-api'
import { useConsoleStore } from '../../../../use-console-store'
import type { NoteActions, NoteChange } from '../types'
import { changeFailureWords, changeWords } from '../utils'
import { useRefreshMemory } from './use-refresh-memory'
import { useUndo } from './use-undo'

const apply = ({ kind, note }: NoteChange) =>
  kind === 'delete'
    ? deleteMemoryNote(note.id)
    : updateMemoryNote(note.id, { status: kind === 'retire' ? 'retired' : 'active' })

/** Nothing here asks first: each toast takes its own change back. */
export function useNoteActions(): NoteActions {
  const refresh = useRefreshMemory()
  const { mutate: undo } = useUndo()
  const mutation = useMutation({
    mutationFn: apply,
    onSuccess: ({ activityId, findings }, change) => {
      useConsoleStore
        .getState()
        .flash(changeWords(change, findings), activityId ? () => undo(activityId) : undefined)
    },
    onError: (error, change) =>
      useConsoleStore.getState().flashFailure(changeFailureWords(change, error)),
    onSettled: refresh,
  })
  return { isPending: mutation.isPending, run: (change) => mutation.mutate(change) }
}
