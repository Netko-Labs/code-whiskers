import { useState } from 'react'
import { boundsOf } from '../../../telemetry-time'
import type { RangeChoicesProps, RangeForm } from '../types'
import { readDraft, toFieldValue } from '../utils'

/** Starts from the window on screen, so moving one end is one edit. */
export function useRangeForm(
  { search, fallback, onPick }: RangeChoicesProps,
  retentionDays: number,
): RangeForm {
  const [draft, setDraft] = useState(() => {
    const { from, to } = boundsOf(search, fallback)
    return { from: toFieldValue(from), to: toFieldValue(to) }
  })
  const [error, setError] = useState<string | null>(null)

  return {
    draft,
    error,
    setEnd: (end, value) => {
      setError(null)
      setDraft((current) => ({ ...current, [end]: value }))
    },
    submit: () => {
      const outcome = readDraft(draft, retentionDays)
      if ('error' in outcome) setError(outcome.error)
      else onPick(outcome)
    },
  }
}
