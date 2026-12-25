import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useRetryFailed } from '@/components/console/shared/failed-reads'
import { useConsoleStore } from '@/components/console/use-console-store'
import {
  instanceReviewerQuery,
  type LimitName,
  type Limits,
  limitsQuery,
  updateLimits,
} from '@/integrations/studio-api'
import { whiskersInstanceQuery } from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'
import type { LimitsDraft, LimitsForm } from '../types'
import { limitsDraftFrom, lossOf, parseLimits } from '../utils'

/** Studio keeps the limits; what is in force, and why, only the worker knows. */
export function useLimitsForm(): LimitsForm {
  const queryClient = useQueryClient()
  const query = useQuery({ ...limitsQuery(), retry: false })
  const worker = useQuery({ ...instanceReviewerQuery(), retry: false })
  const retry = useRetryFailed()
  const [edits, setEdits] = useState<Partial<LimitsDraft>>({})
  const saved = limitsDraftFrom(query.data?.limits)
  const draft = { ...saved, ...edits }
  const { limits, errors } = parseLimits(draft)
  const origins = worker.data?.limits ?? {}
  const isEdited = (name: LimitName) => draft[name].trim() !== saved[name]
  const isDirty = (Object.keys(edits) as LimitName[]).some(isEdited)

  const mutation = useMutation({
    mutationFn: (next: Limits) => updateLimits(next),
    onSuccess: (record) => {
      queryClient.setQueryData(limitsQuery().queryKey, record)
      void queryClient.invalidateQueries({
        queryKey: instanceReviewerQuery().queryKey,
        exact: true,
      })
      void queryClient.invalidateQueries({ queryKey: whiskersInstanceQuery().queryKey })
      setEdits({})
      useConsoleStore.getState().flash('Limits saved')
    },
    onError: (error) =>
      useConsoleStore.getState().flashFailure(`Not saved: ${failureReason(error)}`),
  })

  return {
    draft,
    errors,
    origins,
    isWorkerSilent: worker.isError,
    loss: lossOf(limits, query.data?.limits, origins),
    isEdited,
    isDirty,
    isPending: mutation.isPending,
    isLoading: query.isPending,
    isError: query.isLoadingError,
    retry,
    setValue: (name, value) => setEdits((current) => ({ ...current, [name]: value })),
    resetField: (name) => setEdits(({ [name]: _, ...others }) => others),
    reset: () => setEdits({}),
    save: () => {
      if (limits && isDirty && !mutation.isPending) mutation.mutate(limits)
    },
  }
}
