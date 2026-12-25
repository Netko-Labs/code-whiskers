import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import {
  rerunReview,
  WHISKERS_QUERY_KEY,
  whiskersPullRequestReviewsQuery,
} from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'
import type { ReviewThread } from '../../../shared/review-thread'
import type { RerunNote, RerunState } from '../types'
import { rerunNote, reviewSince } from '../utils'

/**
 * Asks for another review. The worker's answer stays on the page until that review is there, and
 * then the page is that review's.
 */
export function useRerun({ target, facts, latest, selected }: ReviewThread): RerunState {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const about = (facts.review ?? latest).id
  const [note, setNote] = useState<RerunNote | null>(null)
  const { mutate, isPending } = useMutation({
    mutationFn: () => rerunReview(target),
    onMutate: () => setNote(null),
    onSuccess: async (answer) => {
      setNote({ about, ...rerunNote(answer) })
      await queryClient.invalidateQueries({ queryKey: [WHISKERS_QUERY_KEY, 'reviews'] })
      if (answer.state !== 'started') return
      const { queryKey } = whiskersPullRequestReviewsQuery(selected.id)
      const reviewId = reviewSince(latest, queryClient.getQueryData(queryKey))
      if (reviewId) {
        void navigate({ to: '/console/reviews/$reviewId', params: { reviewId }, replace: true })
      }
    },
    onError: (error) =>
      setNote({ about, text: `Not started: ${failureReason(error)}`, isRefused: true }),
  })

  return {
    ask: () => mutate(),
    isAsking: isPending,
    note: note?.about === about ? note : null,
  }
}
