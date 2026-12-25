import { PullRequestEventSchema } from '@code-whiskers/whiskers-domain'
import { receivePullRequest, type WantedReview } from '../../src/review'
import { allDone } from '../review-run/support'
import { describePull, type PullRequest, REF } from './pull-request'

/** GitHub's webhook about the pull request as it is now. What it asks for goes on in the queue. */
export const deliver = (pull: PullRequest, action = 'synchronize', wanted: WantedReview = 'push') =>
  receivePullRequest(
    PullRequestEventSchema.parse({
      action,
      number: REF.prNumber,
      pull_request: describePull(pull),
      repository: { name: REF.repo, owner: { login: REF.owner } },
      installation: { id: 7 },
      sender: { login: 'ana' },
    }),
    wanted,
  )

/** The same, once everything it asked for is done. */
export async function deliverAndWait(...told: Parameters<typeof deliver>): Promise<void> {
  await deliver(...told)
  await allDone()
}
