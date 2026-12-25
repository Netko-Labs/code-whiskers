import { createLogger } from '@code-whiskers/logger'
import type { PullRequest, PullRequestEvent } from '@code-whiskers/whiskers-domain'
import { isUndecided, recordPullRequest } from '../../mutations'
import { getOpenPullRequestsOn, hasReviewToReplace } from '../../queries'
import type { PrRef } from '../github'
import { applyDecision } from '../recompute'
import { isRepositoryWatched } from '../watching'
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

/** What held this pull request also held the others with the same head: they have one check. */
async function letOthersGo({ owner, repo, headSha }: PullRequest): Promise<void> {
  if (!headSha) return
  const others = await getOpenPullRequestsOn({ owner, repo }, headSha)
  for (const prNumber of others) void applyDecision({ owner, repo, prNumber })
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
  if (news.pull.state !== 'open') await letOthersGo(news.pull)
  const isWholeDiff = wanted === 'whole_diff' || news.isNewBase
  if (wanted === 'none' && !isWholeDiff) return undefined
  const isWatched = await isRepositoryWatched(`${ref.owner}/${ref.repo}`)
  if (!isWatched) {
    logger.info(ref, 'repository is paused in CodeWhiskers — review skipped')
    // A verdict about another diff must not stay the last word: it is replaced by a review that
    // ends unread, and whoever is reviewed next here owes the whole diff.
    if (!isWholeDiff || !(await hasReviewToReplace(ref))) return undefined
  }
  const { outcome } = await admitPush(news, { isForced: isWholeDiff, isReplacing: isWholeDiff })
  // Reopened, or a push was taken back: what people decided meanwhile is not in that verdict.
  if (outcome === 'reviewed') void applyDecision(ref)
  void serveQueue()
  return !isWatched || outcome === 'outdated' || outcome === 'reviewed' ? undefined : ref
}
