import type { QueryClient } from '@tanstack/react-query'
import { type Repository, repositoriesQuery, triageQuery } from '@/integrations/studio-api'
import {
  whiskersMergeBriefQuery,
  whiskersMergeBriefSchema,
  whiskersPullRequestReviewsQuery,
  whiskersPullRequestReviewsSchema,
} from '@/integrations/whiskers'
import type { PullRequestSeed } from './types'
import { pull, repository } from './utils'
import { FIRST, FOUND, SECOND } from './values'

/** The review the page of a seeded pull request is opened on. */
export const openedOn = ({ at, pushes = [SECOND] }: PullRequestSeed): string =>
  at ?? pushes[0]?.id ?? ''

/** A pull request in its second round, unless told otherwise. Read as the browser reads an answer. */
export const seedPullRequest =
  (seed: PullRequestSeed) =>
  (queryClient: QueryClient): void => {
    const { pushes = [SECOND, FIRST], findings = FOUND, pullRequest = {} } = seed
    const { total = pushes.length, answered, brief, botHandle, more } = seed
    queryClient.setQueryData(
      whiskersPullRequestReviewsQuery(openedOn(seed)).queryKey,
      whiskersPullRequestReviewsSchema.parse({
        pull: pullRequest && pull({ headSha: pushes[0]?.headSha, ...pullRequest }),
        pushes,
        findings,
        answered,
        total,
        botHandle,
      }),
    )
    queryClient.setQueryData(triageQuery().queryKey, [])
    if (brief) {
      queryClient.setQueryData(
        whiskersMergeBriefQuery({ owner: 'Acme', repo: 'web', prNumber: 7 }).queryKey,
        whiskersMergeBriefSchema.parse({ head: 'a', round: 2, verdict: 'mergeable', ...brief }),
      )
    }
    more?.(queryClient)
  }

/** Its repository as studio lists it, where GitHub's spelling can differ from the worker's. */
export const withRepository =
  (extra: Partial<Repository>) =>
  (queryClient: QueryClient): void => {
    queryClient.setQueryData(repositoriesQuery().queryKey, [
      repository({ owner: 'acme', ...extra }),
    ])
  }
