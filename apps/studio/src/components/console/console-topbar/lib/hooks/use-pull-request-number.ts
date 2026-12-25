import { useQuery } from '@tanstack/react-query'
import { whiskersPullRequestReviewsQuery } from '@/integrations/whiskers'
import { REVIEW_PATH } from '../values'

/** "#426" at the address of one of its reviews, as soon as the page there has read it. */
export function usePullRequestNumber(pathname: string): string | undefined {
  const reviewId = REVIEW_PATH.exec(pathname)?.[1] ?? ''
  const { data } = useQuery({
    ...whiskersPullRequestReviewsQuery(reviewId),
    enabled: false,
    placeholderData: undefined,
  })
  const number = data?.pushes[0]?.prNumber
  return number === undefined ? undefined : `#${number}`
}
