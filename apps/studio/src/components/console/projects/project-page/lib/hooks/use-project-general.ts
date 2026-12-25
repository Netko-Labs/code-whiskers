import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  type ProjectPatch,
  updateWhiskersProject,
  WHISKERS_QUERY_KEY,
  type WhiskersProject,
} from '@/integrations/whiskers'
import { changesBetween } from '@/shared/changes-between'
import { failureReason } from '@/shared/failure-reason'
import { flash, flashFailure } from '../../../../shared/flash'
import { useRepositoryChoice } from '../../../../shared/project-setup'
import type { GeneralDraft, GeneralForm } from '../types'
import { NAME_MISSING } from '../values'

const UNCHANGED: GeneralDraft = {}

export function useProjectGeneral(project: WhiskersProject): GeneralForm {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(UNCHANGED)
  const repositories = useRepositoryChoice(project.repository)
  const linked = project.repository ?? ''
  const { name = project.name, repository = linked } = draft
  const changes = changesBetween(
    { name: project.name, repository: project.repository },
    { name: name.trim(), repository: repository || null },
  )
  const isDirty = Object.keys(changes).length > 0
  const mutation = useMutation({
    mutationFn: (patch: ProjectPatch) => updateWhiskersProject(project.id, patch),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY, 'project', project.id] })
      setDraft(UNCHANGED)
      void queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY] })
      flash(`${saved.name} saved`)
    },
    onError: (error) => flashFailure(`Not saved: ${failureReason(error)}`),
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
      if (name.trim() && isDirty && !mutation.isPending) mutation.mutate(changes)
    },
  }
}
