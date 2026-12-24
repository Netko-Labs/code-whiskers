import { createLogger } from '@code-whiskers/logger'
import type { PullRequestEvent } from '@code-whiskers/whiskers-domain'
import { isUndecided, recordPullRequest } from '../../mutations'
import type { PrRef } from '../github'
import { repositorySettings } from '../watching'
import { admitPush, dropOutdated } from './admission'
import { askGithubInTime } from './pull-request'
import { serveQueue } from './queue'
import type { PullRequestNews, WantedReview } from './types'
import { factsOf, refOfPull } from './utils'

const logger = createLogger('whiskers-review')

async function newsIn(event: PullRequestEvent): Promise<PullRequestNews> {
  const { pull_request: github, installation, repository, number } = event
  if (github) {
    const facts = factsOf(github, installation?.id)
    const recorded = await recordPullRequest(facts)
    return isUndecided(recorded.pull, facts)
      ? await askGithubInTime(refOfPull(recorded.pull))
      : { github, ...recorded }
  }
  const ref = { owner: repository.owner.login, repo: repository.name, prNumber: number }
  logger.warn({ ...ref, action: event.action }, 'unreadable pull request in a webhook — asking')
  return await askGithubInTime(ref)
}

/**
 * One `pull_request` webhook. All it brings is in the database when this returns: the pull
 * request's state and, if a review is wanted, its place in the queue. Until then it throws, GitHub
 * notes a failed delivery, and the event is asked for again. Returns the pull request if a review
 * of this push is on its way.
 */
export async function receivePullRequest(
  event: PullRequestEvent,
  wanted: WantedReview,
): Promise<PrRef | undefined> {
  const news = await newsIn(event)
  const ref = refOfPull(news.pull)
  await dropOutdated(ref)
  if (wanted === 'none' && !news.isNewBase) return undefined
  if (!(await repositorySettings(`${ref.owner}/${ref.repo}`)).isWatched) {
    logger.info(ref, 'repository is paused in CodeWhiskers — review skipped')
    return undefined
  }
  const isWholeDiff = wanted === 'whole_diff'
  const { outcome } = await admitPush(news, { isForced: isWholeDiff, isReplacing: isWholeDiff })
  void serveQueue()
  return outcome === 'outdated' || outcome === 'reviewed' ? undefined : ref
}
