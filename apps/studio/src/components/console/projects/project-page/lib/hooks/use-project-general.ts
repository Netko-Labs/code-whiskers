import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  updateWhiskersProject,
  WHISKERS_QUERY_KEY,
  type WhiskersProject,
} from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'
import { useRepositoryChoice } from '../../../../shared/project-setup'
import { useConsoleStore } from '../../../../use-console-store'
import type { GeneralDraft, GeneralForm } from '../types'
import { NAME_MISSING } from '../values'

const UNCHANGED: GeneralDraft = {}

export function useProjectGeneral(project: WhiskersProject): GeneralForm {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(UNCHANGED)
  const repositories = useRepositoryChoice(project.repository)
  const linked = project.repository ?? ''
  const { name = project.name, repository = linked } = draft
  const isDirty = name.trim() !== project.name || repository !== linked
  const mutation = useMutation({
    mutationFn: () =>
      updateWhiskersProject(project.id, { name: name.trim(), repository: repository || null }),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY, 'project', project.id] })
      setDraft(UNCHANGED)
      void queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY] })
      useConsoleStore.getState().flash(`${saved.name} saved`)
    },
    onError: (error) =>
      useConsoleStore.getState().flashFailure(`Not saved: ${failureReason(error)}`),
  })

  return {
    name,
    repository,
    repositories,
    nameError: name.trim() ? null : NAME_MISSING,
    isDirty,
    isPending: mutation.isPending,
    change: (patch) => setDraft((previous) => ({ ...previous, ...patch })),
    reset: () => setDraft(UNCHANGED),
    save: () => {
      if (name.trim() && isDirty && !mutation.isPending) mutation.mutate()
    },
  }
}
