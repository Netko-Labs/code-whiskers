import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { createWhiskersProject, WHISKERS_QUERY_KEY } from '@/integrations/whiskers'
import { repositoryName } from '../../../../shared/console-scope'
import { failureReason } from '../../../../shared/failure-reason'
import { useRepositoryChoice } from '../../../../shared/project-setup'
import type { ProjectDraft, ProjectDraftFields } from '../types'
import { NAME_MISSING } from '../values'

const UNTOUCHED: ProjectDraftFields = { name: null, repository: '', isTried: false }

/** The name follows the repository until someone types their own. */
export function useProjectDraft(): ProjectDraft {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [fields, setFields] = useState(UNTOUCHED)
  const repositories = useRepositoryChoice()
  const name = fields.name ?? (fields.repository ? repositoryName(fields.repository) : '')
  const mutation = useMutation({
    mutationFn: () => createWhiskersProject(name.trim(), fields.repository || null),
    onSuccess: ({ id }) => {
      void queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY] })
      void navigate({ to: '/console/projects/$projectId/setup', params: { projectId: id } })
    },
  })
  const change = (patch: Partial<ProjectDraftFields>) =>
    setFields((previous) => ({ ...previous, ...patch }))

  return {
    name,
    repository: fields.repository,
    repositories,
    nameError: fields.isTried && !name.trim() ? NAME_MISSING : null,
    failure: mutation.isError ? `Not created: ${failureReason(mutation.error)}` : null,
    isPending: mutation.isPending || mutation.isSuccess,
    setName: (next) => change({ name: next }),
    setRepository: (repository) => change({ repository }),
    create: () => {
      change({ isTried: true })
      if (name.trim()) mutation.mutate()
    },
  }
}
