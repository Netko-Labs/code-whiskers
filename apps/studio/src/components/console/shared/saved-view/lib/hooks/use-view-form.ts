import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { failureReason } from '@/shared/failure-reason'
import type { ViewFormModel, ViewFormProps } from '../types'

export function useViewForm({
  initial,
  onSubmit,
  onClose,
}: Pick<ViewFormProps, 'initial' | 'onSubmit' | 'onClose'>): ViewFormModel {
  const [draft, setDraft] = useState(initial)
  const [isTried, setTried] = useState(false)
  const name = draft.name.trim()
  const { mutate, error, isPending, reset } = useMutation({
    mutationFn: () => onSubmit({ ...draft, name }),
    onSuccess: onClose,
  })

  return {
    draft,
    problem: isTried && !name ? 'Give it a name you will know it by.' : undefined,
    failure: error ? `Not saved: ${failureReason(error)}` : null,
    isPending,
    update: (patch) => {
      if (error) reset()
      setDraft((current) => ({ ...current, ...patch }))
    },
    submit: () => {
      setTried(true)
      if (name) mutate()
    },
  }
}
