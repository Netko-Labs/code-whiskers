import { createLogger } from '@code-whiskers/logger'
import type { ReviewAdmission } from '../../mutations'
import { getReviewStatus } from '../../queries'
import type { PrRef } from '../github'
import { isTransient } from '../retry'
import type { RequestScope, ReviewRequest } from '../types'
import { repositorySettings } from '../watching'
import { admitPush } from './admission'
import { askGithubInTime } from './pull-request'
import { serveQueue } from './queue'
import type { PullRequestNews } from './types'

const logger = createLogger('whiskers-review')

export const PAUSED: ReviewRequest = {
  state: 'paused',
  message: 'Reviews are paused for this repository. Ask again once they are resumed.',
}

/** Says what to do about it: wait for GitHub, or look after our access to the repository. */
const unreachable = (error: unknown): ReviewRequest => ({
  state: 'unreachable',
  message: isTransient(error)
    ? 'GitHub is not answering right now. Try again in a minute.'
    : 'GitHub does not show this pull request. Check that CodeWhiskers still has access to it.',
})

/** What whoever asked for a review hears about its place in the queue. */
export async function answerTo(
  admission: ReviewAdmission,
  headSha: string,
): Promise<ReviewRequest> {
  await serveQueue()
  const sha = headSha.slice(0, 7)
  if (admission.outcome === 'admitted') {
    const isWaiting = (await getReviewStatus(admission.review.id)) === 'pending'
    return {
      state: 'started',
      message: isWaiting ? `${sha} is waiting for its turn.` : `Reviewing ${sha}.`,
    }
  }
  if (admission.outcome === 'waiting') {
    return { state: 'running', message: `${sha} is already waiting for its turn.` }
  }
  if (admission.outcome === 'outdated') {
    return { state: 'running', message: 'A newer push has just arrived and gets its own review.' }
  }
  return { state: 'running', message: 'This push is already being reviewed.' }
}

export async function admitHead(
  news: PullRequestNews,
  scope: RequestScope = 'whole',
): Promise<ReviewRequest> {
  if (news.pull.state !== 'open') {
    return { state: 'closed', message: 'This pull request is closed.' }
  }
  const options = scope === 'whole' ? { isForced: true } : { isRepeated: true }
  return await answerTo(await admitPush(news, options), news.github.head.sha)
}

/** Reviews the current head again and says what became of the request; the review runs on its own. */
export async function requestReview(ref: PrRef, scope?: RequestScope): Promise<ReviewRequest> {
  const { isWatched } = await repositorySettings(`${ref.owner}/${ref.repo}`)
  if (!isWatched) return PAUSED
  let news: PullRequestNews
  try {
    news = await askGithubInTime(ref)
  } catch (error) {
    logger.warn({ ...ref, err: error }, 'review requested, but GitHub gave no head')
    return unreachable(error)
  }
  return await admitHead(news, scope)
}
