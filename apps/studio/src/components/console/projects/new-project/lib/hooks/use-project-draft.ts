import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { createWhiskersProject, WHISKERS_QUERY_KEY } from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'
import { useStillHere } from '@/shared/still-here'
import { repositoryName } from '../../../../shared/console-scope'
import { flash, flashFailure } from '../../../../shared/flash'
import { useRepositoryChoice } from '../../../../shared/project-setup'
import type { ProjectDraft, ProjectDraftFields } from '../types'
import { NAME_MISSING } from '../values'

const UNTOUCHED: ProjectDraftFields = { name: null, repository: '', isTried: false }

const notCreated = (error: unknown) => `Not created: ${failureReason(error)}`

/** The name follows the repository until someone types their own. */
export function useProjectDraft(): ProjectDraft {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const isStillHere = useStillHere()
  const [fields, setFields] = useState(UNTOUCHED)
  const repositories = useRepositoryChoice()
  const name = fields.name ?? (fields.repository ? repositoryName(fields.repository) : '')
  const mutation = useMutation({
    mutationFn: () => createWhiskersProject(name.trim(), fields.repository || null),
    onSuccess: ({ id }) => {
      void queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY] })
      if (!isStillHere()) return flash(`${name.trim()} created`)
      void navigate({ to: '/console/projects/$projectId/setup', params: { projectId: id } })
    },
    onError: (error) => {
      if (!isStillHere()) flashFailure(notCreated(error))
    },
  })
  const change = (patch: Partial<ProjectDraftFields>) =>
    setFields((previous) => ({ ...previous, ...patch }))

  return {
    name,
    repository: fields.repository,
    repositories,
    nameError: fields.isTried && !name.trim() ? NAME_MISSING : null,
    failure: mutation.isError ? notCreated(mutation.error) : null,
    isPending: mutation.isPending || mutation.isSuccess,
    setName: (next) => change({ name: next }),
    setRepository: (repository) => change({ repository }),
    create: () => {
      change({ isTried: true })
      if (name.trim()) mutation.mutate()
    },
  }
}
