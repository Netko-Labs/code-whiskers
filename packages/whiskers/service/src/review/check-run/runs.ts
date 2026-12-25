import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { Review } from '@code-whiskers/whiskers-domain'
import { hasGithubApp } from '../../github-access'
import { isOvertaken } from '../../queries'
import { createTurns } from '../../shared/turns'
import { CHECK_NAME } from '../constants'
import { octokitFor, type PrRef, startCheckRun } from '../github'
import { isTransient } from '../retry'
import type { CheckCompletion, CheckResult } from '../types'
import { listRuns, openRunsOf } from './commit-runs'
import { finish } from './finish'
import { completionOf } from './output'
import type { Ending, LastWord } from './types'

const logger = createLogger('whiskers-review')

/**
 * The run this process last opened for each commit under review: its id, or null when GitHub refused
 * one. Every step waits for the one before it, so `in_progress` can never overtake `completed`.
 */
const openRuns = new Map<string, Promise<number | null>>()

/**
 * The last word on each review, until GitHub has taken it. One it refused is offered again, since an
 * open check can hold a merge, but never after the word that took its place.
 */
const unsaid = new Map<string, LastWord>()
/** Two reviews of a commit can end at once: the second must see the runs the first dealt with. */
const inTurn = createTurns()

/** Where GitHub leads whoever wants more than a check says. */
const pageOf = ({ id }: Review): string =>
  new URL(`/console/reviews/${id}`, whiskersEnvConfig.app.webBaseUrl).toString()

const commitOf = ({ owner, repo }: PrRef, headSha: string) => `${owner}/${repo}@${headSha}`
const keyOf = (ref: PrRef, headSha: string) => `${commitOf(ref, headSha)}#${ref.prNumber}`

function withoutCheck(ref: PrRef, headSha: string) {
  return (error: unknown): null => {
    logger.warn(
      { ...ref, headSha, err: error },
      'no check on this push — a 403 means the GitHub App lacks Checks: read and write',
    )
    return null
  }
}

const openRunOf = async (ref: PrRef, headSha: string): Promise<number | null> => {
  const known = openRuns.get(keyOf(ref, headSha))
  if (known) return await known
  const found = openRunsOf(ref, await listRuns(ref, headSha).catch(() => []))
  return found.length > 0 ? Math.max(...found) : null
}

async function createQueuedRun({ owner, repo, prNumber }: PrRef, review: Review): Promise<number> {
  const octokit = await octokitFor(owner, repo)
  const { data } = await octokit.request('POST /repos/{owner}/{repo}/check-runs', {
    owner,
    repo,
    name: CHECK_NAME,
    head_sha: review.headSha,
    external_id: String(prNumber),
    status: 'queued',
    details_url: pageOf(review),
  })
  return Number(data.id)
}

async function markInProgress({ owner, repo }: PrRef, runId: number): Promise<number> {
  const octokit = await octokitFor(owner, repo)
  await octokit
    .request('PATCH /repos/{owner}/{repo}/check-runs/{check_run_id}', {
      owner,
      repo,
      check_run_id: runId,
      status: 'in_progress',
    })
    .catch((error: unknown) => {
      logger.warn({ owner, repo, runId, err: error }, 'the check still says queued')
    })
  return runId
}

/**
 * Shows on the commit that a review is coming, in a run of its own: another container may finish the
 * one before it at any moment. No review waits for this. Says, once GitHub has the run, whether it
 * is still as it was opened.
 */
export async function queueCheckRun(ref: PrRef, review: Review): Promise<boolean> {
  if (!hasGithubApp()) return false
  const { headSha } = review
  const key = keyOf(ref, headSha)
  const run = createQueuedRun(ref, review).catch(withoutCheck(ref, headSha))
  openRuns.set(key, run)
  return (await run) !== null && openRuns.get(key) === run
}

export function beginCheckRun(ref: PrRef, review: Review): void {
  if (!hasGithubApp()) return
  const { headSha } = review
  openRuns.set(
    keyOf(ref, headSha),
    openRunOf(ref, headSha)
      .then((runId) =>
        runId === null ? startCheckRun(ref, headSha, pageOf(review)) : markInProgress(ref, runId),
      )
      .catch(withoutCheck(ref, headSha)),
  )
}

/**
 * Finishes the check of the commit a review was about: every run that is open for it. Nothing
 * happens while another review of the push has the last word: that one finishes it.
 */
async function finishRuns({ ref, review, ending }: LastWord): Promise<void> {
  const { headSha } = review
  const key = keyOf(ref, headSha)
  const own = openRuns.get(key)
  openRuns.delete(key)
  const runs = await listRuns(ref, headSha)
  const openIds = new Set(openRunsOf(ref, runs))
  const ownId = await own
  if (ownId) openIds.add(ownId)
  // Asked after the list was read: a review is in the database before its run is on GitHub, so
  // when no other one is to come, none of these runs is waiting for it.
  if (await isOvertaken(review)) return
  const done = { ...(await ending()), detailsUrl: pageOf(review) }
  await finish(ref, headSha, runs, [...openIds], done)
}

async function say(word: LastWord): Promise<void> {
  const { id } = word.review
  if (unsaid.get(id) !== word) return
  word.isRefused = false
  try {
    await finishRuns(word)
  } catch (error) {
    word.isRefused = isTransient(error)
    throw error
  } finally {
    if (!word.isRefused && unsaid.get(id) === word) unsaid.delete(id)
  }
}

/** Tells GitHub how a review ended, or what became of its verdict since. Checks are App-only. */
export async function finishCheckRun(ref: PrRef, review: Review, ending: Ending): Promise<void> {
  if (!hasGithubApp()) return
  const word: LastWord = { ref, review, ending, isRefused: false }
  unsaid.set(review.id, word)
  await inTurn(commitOf(ref, review.headSha), () => say(word))
}

export const postCompletedCheckRun = (
  ref: PrRef,
  review: Review,
  done: CheckCompletion,
): Promise<void> => finishCheckRun(ref, review, async () => done)

export const completeCheckRun = (ref: PrRef, review: Review, result: CheckResult): Promise<void> =>
  postCompletedCheckRun(ref, review, completionOf(ref, review.headSha, result))

/** Ends the runs another worker left open for a review. Where none is open, none is added. */
export async function endOpenRuns(
  ref: PrRef,
  review: Review,
  done: CheckCompletion,
): Promise<void> {
  if (!hasGithubApp()) return
  const { headSha } = review
  await inTurn(commitOf(ref, headSha), async () => {
    const runs = await listRuns(ref, headSha)
    const openIds = openRunsOf(ref, runs)
    if (openIds.length === 0 || (await isOvertaken(review))) return
    await finish(ref, headSha, runs, openIds, done)
  })
}

/** Offers GitHub again what it did not take while it was down. */
export async function retryCheckRuns(): Promise<void> {
  for (const word of [...unsaid.values()].filter(({ isRefused }) => isRefused)) {
    const { ref, review } = word
    await inTurn(commitOf(ref, review.headSha), () => say(word)).catch((error: unknown) => {
      logger.warn({ ...ref, headSha: review.headSha, err: error }, 'the check is still open')
    })
  }
}
