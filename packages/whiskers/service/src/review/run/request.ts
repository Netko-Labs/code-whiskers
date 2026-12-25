import { createLogger } from '@code-whiskers/logger'
import type { CheckRerunEvent, Review } from '@code-whiskers/whiskers-domain'
import { getReviewOfCommit, getReviewStatus } from '../../queries'
import { completeCheckRun } from '../check-run'
import { CHECK_NAME } from '../constants'
import type { PrRef } from '../github'
import { isTransient } from '../retry'
import type { RequestScope, ReviewRequest } from '../types'
import { repositorySettings } from '../watching'
import { admitPush } from './admission'
import { askGithubInTime } from './pull-request'
import { serveQueue } from './queue'
import type { PullRequestNews } from './types'
import { messageOf, refOf } from './utils'

const logger = createLogger('whiskers-review')

const PAUSED: ReviewRequest = {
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

async function admitHead(
  news: PullRequestNews,
  scope: RequestScope = 'whole',
): Promise<ReviewRequest> {
  if (news.pull.state !== 'open') {
    return { state: 'closed', message: 'This pull request is closed.' }
  }
  const admission = await admitPush(
    news,
    scope === 'whole' ? { isForced: true } : { isRepeated: true },
  )
  await serveQueue()
  const sha = news.github.head.sha.slice(0, 7)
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

/** Reviews the current head again and says what became of the request; the review runs on its own. */
export async function requestReview(ref: PrRef, scope?: RequestScope): Promise<ReviewRequest> {
  const { isWatched } = await repositorySettings(`${ref.owner}/${ref.repo}`)
  if (!isWatched) return PAUSED
  let news: PullRequestNews
  try {
    news = await askGithubInTime(ref)
  } catch (error) {
    logger.warn({ ...ref, err: messageOf(error) }, 'review requested, but GitHub gave no head')
    return unreachable(error)
  }
  return await admitHead(news, scope)
}

async function rerun(review: Review, repo: string): Promise<ReviewRequest | undefined> {
  const ref = refOf(review)
  const { headSha, status } = review
  if (!(await repositorySettings(repo)).isWatched) {
    // Without a word the button seems broken; a verdict that stands is left alone.
    if (status !== 'completed') await completeCheckRun(ref, review, { stopped: PAUSED.message })
    return PAUSED
  }
  const news = await askGithubInTime(ref)
  // The check of an older commit; the newest one has a review of its own, unless its diff is another now.
  if (news.pull.headSha !== headSha && !news.isNewBase) return undefined
  return await admitHead(news)
}

/**
 * Someone pressed Re-run on GitHub. The commit leads to the pull request: GitHub names none for a
 * fork. Undefined when there is nothing of ours to run again. Throws while GitHub does not answer,
 * so that the event is delivered again.
 */
export async function rerunCheck(event: CheckRerunEvent): Promise<ReviewRequest | undefined> {
  const { check_run: run, check_suite: suite, repository } = event
  const headSha = run ? run.head_sha : suite?.head_sha
  if (!headSha || (run && run.name !== CHECK_NAME)) return undefined
  const [owner = '', repo = ''] = repository.full_name.split('/')
  const prNumber = Number(run?.external_id) || undefined
  const review = await getReviewOfCommit({ id: repository.id, owner, repo }, headSha, prNumber)
  if (!review) return undefined
  try {
    return await rerun(review, repository.full_name)
  } catch (error) {
    if (isTransient(error)) throw error
    logger.warn({ ...refOf(review), headSha, err: messageOf(error) }, 'check not run again')
    return undefined
  }
}
