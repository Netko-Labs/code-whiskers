import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { PullRequest } from '@code-whiskers/whiskers-domain'
import { hasGithubApp } from '../../github-access'
import { addReviewedPullRequests, closeMissingPullRequest } from '../../mutations'
import { getDueStackLooks, getUnconfirmedPullRequests } from '../../queries'
import { httpStatusOf } from '../../shared/errors'
import { applyDecision } from '../recompute'
import { admitPush, dropOutdated } from './admission'
import { RECONCILE_BACKOFF_MS, RECONCILE_BATCH, SILENT_AFTER_MS } from './constants'
import { askGithub } from './pull-request'
import type { PullRequestNews } from './types'
import { refOfPull } from './utils'

const logger = createLogger('whiskers-review')

/** When a pull request GitHub gave no answer about may be asked about again, by row id. */
const askAgainAt = new Map<string, number>()

/** Does what GitHub's answer asks for when no push came with it: only a new base branch is read. */
export async function followNews(news: PullRequestNews): Promise<void> {
  await dropOutdated(refOfPull(news.pull))
  if (news.replacement) await admitPush(news)
}

async function confirm(row: PullRequest, now: number): Promise<void> {
  const ref = refOfPull(row)
  try {
    await followNews(await askGithub(ref))
  } catch (error) {
    askAgainAt.set(row.id, now + RECONCILE_BACKOFF_MS)
    if (httpStatusOf(error) !== 404) {
      logger.warn({ ...ref, err: error }, 'pull request state not confirmed')
      return
    }
    logger.info(ref, 'GitHub does not show this pull request — taken for closed')
    await closeMissingPullRequest(row.id)
    await dropOutdated(ref)
  }
}

/**
 * Asks GitHub about the pull requests whose state we only guess, from before it was kept or out of
 * the App's sight, and about open ones that went quiet and may have closed while no webhook got
 * through. A few at a time. It corrects what we know and starts no review, but for a new base branch:
 * there the last verdict is about another diff, and no webhook is going to say so any more.
 */
export async function reconcilePullRequests(now = Date.now()): Promise<void> {
  // Without credentials GitHub denies every private repository exists.
  if (!hasGithubApp() && !whiskersEnvConfig.github.token) return
  await addReviewedPullRequests()
  for (const [id, at] of askAgainAt) if (at <= now) askAgainAt.delete(id)
  const unconfirmed = await getUnconfirmedPullRequests(
    new Date(now - SILENT_AFTER_MS),
    [...askAgainAt.keys()],
    RECONCILE_BATCH,
  )
  for (const row of unconfirmed) await confirm(row, now)
  // Heard by a worker that was gone before it could look, or said again and worth a second look.
  for (const row of await getDueStackLooks(new Date(now), RECONCILE_BATCH)) {
    await applyDecision(refOfPull(row))
  }
}
