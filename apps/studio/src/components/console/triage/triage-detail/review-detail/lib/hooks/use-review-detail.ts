import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { ConsoleItem } from '@/components/console/shared/console-model'
import { useConsoleStore } from '@/components/console/use-console-store'
import { rerunReview, whiskersReviewQuery, whiskersReviewsQuery } from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'
import type { ReviewDetailData } from '../types'
import { pushesOf } from '../utils'

/** This push's review and findings, plus every other push on the same pull request. */
export function useReviewDetail(item: ConsoleItem): ReviewDetailData {
  const detail = useQuery({
    ...whiskersReviewQuery(item.sourceId ?? ''),
    enabled: !!item.sourceId,
    retry: false,
  })
  const { data: reviews } = useQuery({ ...whiskersReviewsQuery(), retry: false })

  return useMemo(() => {
    const review = detail.data?.review

    return {
      review,
      findings: detail.data?.findings ?? [],
      pushes: pushesOf(reviews ?? [], item),
      isLoading: detail.isLoading,
      isError: detail.isError,
      rerun: () => {
        if (!review) return
        const { owner, repo, prNumber } = review
        rerunReview({ owner, repo, prNumber })
          .then(({ message }) =>
            useConsoleStore
              .getState()
              .flash(message ?? `Reviewing #${prNumber} again — results land in a minute or two`),
          )
          .catch((error: unknown) =>
            useConsoleStore.getState().flash(`Not started: ${failureReason(error)}`),
          )
      },
    }
  }, [detail.data, detail.isLoading, detail.isError, reviews, item])
}
