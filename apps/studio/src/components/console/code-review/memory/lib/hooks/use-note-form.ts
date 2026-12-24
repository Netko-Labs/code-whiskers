import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { createMemoryNote, updateMemoryNote } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { useConsoleStore } from '../../../../use-console-store'
import type { NoteFormProps, NoteFormState } from '../types'
import { inputOf, problemsOf } from '../utils'
import { useRefreshMemory } from './use-refresh-memory'
import { useUndo } from './use-undo'

export function useNoteForm({
  initial,
  onDone,
}: Pick<NoteFormProps, 'initial' | 'onDone'>): NoteFormState {
  const [draft, setDraft] = useState(initial)
  const [isTried, setTried] = useState(false)
  const refresh = useRefreshMemory()
  const { mutate: undo } = useUndo()
  const found = problemsOf(draft)

  const { mutate, error, isPending, reset } = useMutation({
    mutationFn: async () => {
      const { installationId, ...note } = inputOf(draft)
      const change = draft.id ? await updateMemoryNote(draft.id, note) : null
      if (!change) await createMemoryNote({ installationId, ...note })
      await refresh()
      return change?.activityId
    },
    onSuccess: (activityId) => {
      useConsoleStore
        .getState()
        .flash(
          `Note ${draft.id ? 'saved' : 'added'}. The next review reads it.`,
          activityId ? () => undo(activityId) : undefined,
        )
      onDone()
    },
  })

  return {
    draft,
    problems: isTried ? found : {},
    failure: error ? `Not saved: ${failureReason(error)}` : null,
    isSaving: isPending,
    update: (patch) => {
      if (error) reset()
      setDraft((current) => ({ ...current, ...patch }))
    },
    submit: () => {
      setTried(true)
      if (Object.keys(found).length === 0) mutate()
    },
  }
}
