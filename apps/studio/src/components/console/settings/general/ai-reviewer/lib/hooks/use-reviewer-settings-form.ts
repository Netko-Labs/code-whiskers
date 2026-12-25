import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useRetryFailed } from '@/components/console/shared/failed-reads'
import { useConsoleStore } from '@/components/console/use-console-store'
import {
  instanceReviewerQuery,
  type ReviewerSettings,
  reviewerSettingsQuery,
  updateReviewerSettings,
} from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import type { ReviewerEdits, ReviewerField, ReviewerSettingsForm } from '../types'
import { activeProviders, draftFrom, parseDraft, withEdit } from '../utils'
import { MODEL_PROVIDER } from '../values'

/** Edits stay local until saved; then the worker is asked again what it runs with. */
export function useReviewerSettingsForm(): ReviewerSettingsForm {
  const queryClient = useQueryClient()
  const query = useQuery({ ...reviewerSettingsQuery(), retry: false })
  const worker = useQuery({ ...instanceReviewerQuery(), retry: false })
  const retry = useRetryFailed()
  const [edits, setEdits] = useState<ReviewerEdits>({})
  const saved = draftFrom(query.data?.settings)
  const draft = { ...saved, ...edits }
  const parsed = parseDraft(draft)
  const isEdited = (field: ReviewerField) => draft[field] !== saved[field]
  const isDirty = (Object.keys(edits) as ReviewerField[]).some(isEdited)
  const isProviderEdited = (field: ReviewerField) =>
    (field === 'model' || field === 'mentionModel') && isEdited(MODEL_PROVIDER[field])

  const mutation = useMutation({
    mutationFn: (settings: ReviewerSettings) => updateReviewerSettings(settings),
    onSuccess: (record) => {
      queryClient.setQueryData(reviewerSettingsQuery().queryKey, record)
      void queryClient.invalidateQueries({
        queryKey: instanceReviewerQuery().queryKey,
        exact: true,
      })
      setEdits({})
      useConsoleStore.getState().flash('Reviewer saved')
    },
    onError: (error) =>
      useConsoleStore.getState().flashFailure(`Not saved: ${failureReason(error)}`),
  })

  return {
    record: query.data,
    reviewer: worker.data,
    isWorkerSilent: worker.isError,
    draft,
    error: parsed.error,
    isDirty,
    isPending: mutation.isPending,
    isLoading: query.isPending,
    isError: query.isLoadingError,
    retry,
    providers: activeProviders(draft, worker.data),
    setField: (field, value) => setEdits((current) => withEdit(current, saved, field, value)),
    resetField: (field) => setEdits(({ [field]: _, ...others }) => others),
    noteOf: (field) => ({
      isEdited: isEdited(field) || isProviderEdited(field),
      origin:
        worker.data?.origins?.[field] ??
        (saved[field] ? { value: saved[field], source: 'console', variable: null } : undefined),
    }),
    reset: () => setEdits({}),
    save: () => {
      if (parsed.settings && isDirty && !mutation.isPending) mutation.mutate(parsed.settings)
    },
  }
}
