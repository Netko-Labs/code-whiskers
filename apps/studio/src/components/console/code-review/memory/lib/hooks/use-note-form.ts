import { useState } from 'react'
import { createMemoryNote, updateMemoryNote } from '@/integrations/studio-api'
import { failureReason } from '../../../../shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import type { NoteDraft, NoteFormState } from '../types'
import { draftError, inputOf } from '../utils'
import { useRefreshMemory } from './use-refresh-memory'
import { useUndo } from './use-undo'

const UNTOUCHED = { error: null, isSaving: false } as const

export function useNoteForm(initial: NoteDraft): NoteFormState {
  const [draft, setDraft] = useState(initial)
  const [status, setStatus] = useState<Pick<NoteFormState, 'error' | 'isSaving'>>(UNTOUCHED)
  const refresh = useRefreshMemory()
  const { mutate: undo } = useUndo()

  async function save(): Promise<void> {
    const { flash } = useConsoleStore.getState()
    const { installationId, ...note } = inputOf(draft)
    if (!draft.id) {
      await createMemoryNote({ installationId, ...note })
      flash('Note added. The next review reads it.')
      return
    }
    const { activityId } = await updateMemoryNote(draft.id, note)
    flash('Note saved. The next review reads it.', activityId ? () => undo(activityId) : undefined)
  }

  return {
    draft,
    ...status,
    update: (patch) => {
      setDraft((current) => ({ ...current, ...patch }))
      setStatus(UNTOUCHED)
    },
    submit: async () => {
      const problem = draftError(draft)
      if (problem) {
        setStatus({ error: problem, isSaving: false })
        return false
      }
      setStatus({ error: null, isSaving: true })
      try {
        await save()
        await refresh()
        return true
      } catch (error) {
        setStatus({ error: `Not saved: ${failureReason(error)}`, isSaving: false })
        return false
      }
    },
  }
}
