import { useMemo } from 'react'
import { useRetryFailed } from '../../../shared/failed-reads'
import type { TriageModel, TriageRequest } from '../types'
import { settledOf, triageModelOf } from '../utils'
import { useIsFresh } from './use-is-fresh'
import { useTriageEntries } from './use-triage-entries'

export function useTriageModel({ bucket, search, words }: TriageRequest): TriageModel {
  const all = useTriageEntries(bucket, search.done === 1 && bucket !== 'snoozed')
  const retry = useRetryFailed()
  const listed = useMemo(
    () => triageModelOf(all, { bucket, search, words: words.trim() }),
    [all, bucket, search, words],
  )
  // Asked only where nothing at hand can tell, so that clearing the inbox ends without a wait.
  const answer = useIsFresh(listed.isEmpty && !all.hasHistory)
  const isFresh = !all.hasHistory && answer

  return useMemo(
    () => ({ ...listed, ...settledOf(listed, isFresh), follow: all.follow, retry }),
    [listed, isFresh, all, retry],
  )
}
