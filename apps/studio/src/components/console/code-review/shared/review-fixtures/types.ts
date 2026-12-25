import type { QueryClient } from '@tanstack/react-query'
import type { WhiskersFinding, WhiskersPullRequest, WhiskersReview } from '@/integrations/whiskers'

/** What the worker answers about one pull request. */
export type PullRequestSeed = {
  /** The review its page is opened on; the newest one unless said. */
  at?: string
  pushes?: WhiskersReview[]
  findings?: WhiskersFinding[]
  /** Reviews the worker has, when it is more than `pushes`. */
  total?: number
  pullRequest?: Partial<WhiskersPullRequest> | null
  brief?: object
  botHandle?: string
  more?: (queryClient: QueryClient) => void
}
