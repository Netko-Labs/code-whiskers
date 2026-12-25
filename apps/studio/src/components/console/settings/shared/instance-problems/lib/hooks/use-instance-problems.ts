import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useRetryFailed } from '@/components/console/shared/failed-reads'
import { instanceHealthQuery, instanceReviewerQuery } from '@/integrations/studio-api'
import { useInstallations } from '../../../installations'
import { SILENCE_RECHECK_MS } from '../constants'
import type { InstanceProblems, ProblemArea } from '../types'
import { isWorkerSilence, problemsOf } from '../utils'

/** The worker is asked every 30 seconds, so a problem shows up and goes away by itself. */
export function useInstanceProblems(about?: ProblemArea): InstanceProblems {
  const health = useQuery({ ...instanceHealthQuery(), retry: false })
  const reviewer = useQuery({
    ...instanceReviewerQuery(),
    retry: false,
    refetchInterval: ({ state }) =>
      state.error || state.data?.github?.app || state.data?.github?.webhooks
        ? SILENCE_RECHECK_MS
        : false,
  })
  const { waiting } = useInstallations()
  const retryFailed = useRetryFailed()
  // While studio itself is out of reach, a 502 is its proxy's and not about the worker.
  const isReviewerSilent = !health.isError && isWorkerSilence(reviewer.error)

  const problems = useMemo(
    () =>
      problemsOf({
        health: health.data,
        reviewer: reviewer.data,
        isReviewerSilent,
        waiting,
      }).filter(({ area }) => !about || area === about || area === 'worker'),
    [health.data, reviewer.data, isReviewerSilent, waiting, about],
  )

  return {
    problems,
    isChecking: health.isFetching || reviewer.isFetching,
    recheck: () => {
      void health.refetch()
      void reviewer.refetch()
      retryFailed()
    },
  }
}
