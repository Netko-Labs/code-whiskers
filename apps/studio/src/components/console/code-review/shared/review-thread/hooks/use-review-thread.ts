import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { ResponseError } from '@/integrations/observability'
import { triageQuery } from '@/integrations/studio-api'
import { whiskersPullRequestReviewsQuery } from '@/integrations/whiskers'
import { useTriageRecords } from '../../../../shared/console-data'
import { useRetryFailed } from '../../../../shared/failed-reads'
import type { ReviewThreadState } from '../types'
import { readThread } from '../utils'

/** No review has this id, or it is no id at all. */
const isGone = (error: unknown): boolean =>
  error instanceof ResponseError && (error.status === 404 || error.status === 422)

/**
 * The pull request a review belongs to, with what was dismissed here taken off its findings. They
 * are those of that review, or with `isAsOfNow` those of the newest.
 */
export function useReviewThread(reviewId: string, isAsOfNow = false): ReviewThreadState {
  const decisions = useQuery({ ...triageQuery(), retry: false })
  const records = useTriageRecords()
  const retry = useRetryFailed()
  const { data, error, isError, isPlaceholderData } = useQuery({
    ...whiskersPullRequestReviewsQuery(reviewId),
    retry: false,
  })

  const thread = useMemo(() => {
    // The one on screen before stays up for another of its own reviews, not for another pull request.
    const isAnother = isPlaceholderData && !data?.pushes.some(({ id }) => id === reviewId)
    // Before the decisions, a finding that was dismissed would stand there as one that holds the merge.
    if (!data || isAnother || decisions.isPending) return null
    return readThread(data, isAsOfNow ? null : reviewId, records)
  }, [data, isPlaceholderData, reviewId, isAsOfNow, records, decisions.isPending])

  const isMissing = isError && isGone(error)
  return {
    thread: isMissing ? null : thread,
    status: isMissing ? 'missing' : thread ? 'ready' : isError ? 'failed' : 'loading',
    isOutOfDate: (isError || decisions.isLoadingError) && !isMissing && thread !== null,
    retry,
  }
}
