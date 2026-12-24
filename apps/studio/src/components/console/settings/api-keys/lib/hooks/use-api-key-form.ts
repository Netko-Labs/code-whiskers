import { ApiKeyCreateSchema } from '@code-whiskers/studio-domain'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { apiKeysQuery, createApiKey } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { formError } from '../../../lib'
import type { ApiKeyDraft, ApiKeyFormModel, ApiKeyFormProps } from '../types'

/** Not optimistic: the secret only exists in studio's answer, and it is shown exactly once. */
export function useApiKeyForm({ onCreated }: ApiKeyFormProps): ApiKeyFormModel {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<ApiKeyDraft>({ name: '', scope: 'read' })
  const [isTried, setTried] = useState(false)
  const problem = formError(ApiKeyCreateSchema, draft)

  const { mutate, error, isPending, reset } = useMutation({
    mutationFn: () => createApiKey(draft.name.trim(), draft.scope),
    onSuccess: ({ key }) => onCreated({ ...draft, name: draft.name.trim(), key }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: apiKeysQuery().queryKey }),
  })

  return {
    draft,
    problem: isTried && problem ? problem : undefined,
    // After a lost answer the key may exist all the same: the list says so, and it can be revoked.
    failure: error ? `No key came back: ${failureReason(error)}` : null,
    isPending,
    update: (patch) => {
      if (error) reset()
      setDraft((current) => ({ ...current, ...patch }))
    },
    submit: () => {
      setTried(true)
      if (!problem) mutate()
    },
  }
}
