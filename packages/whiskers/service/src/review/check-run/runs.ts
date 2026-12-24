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
import { completionOf } from './output'
import type { LastWord } from './types'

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
/** Two reviews of a commit can end at once: the second must see the run the first waited for. */
const inTurn = createTurns()

const keyOf = ({ owner, repo, prNumber }: PrRef, headSha: string) =>
  `${owner}/${repo}#${prNumber}@${headSha}`

function withoutCheck(ref: PrRef, headSha: string) {
  return (error: unknown): null => {
    logger.warn(
      { ...ref, headSha, err: error instanceof Error ? error.message : String(error) },
      'no check on this push — a 403 means the GitHub App lacks Checks: read and write',
    )
    return null
  }
}

/** Our runs on a commit that are not done, also those of workers that stopped or run beside us. */
async function findOpenRuns({ owner, repo }: PrRef, headSha: string): Promise<number[]> {
  const octokit = await octokitFor(owner, repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/commits/{ref}/check-runs', {
    owner,
    repo,
    ref: headSha,
    check_name: CHECK_NAME,
    app_id: Number(whiskersEnvConfig.github.appId),
    filter: 'all',
    per_page: 100,
  })
  return data.check_runs.filter((run) => run.status !== 'completed').map(({ id }) => Number(id))
}

const openRunOf = async (ref: PrRef, headSha: string): Promise<number | null> => {
  const known = openRuns.get(keyOf(ref, headSha))
  if (known) return await known
  const found = await findOpenRuns(ref, headSha).catch(() => [])
  return found.length > 0 ? Math.max(...found) : null
}

async function createQueuedRun({ owner, repo }: PrRef, headSha: string): Promise<number> {
  const octokit = await octokitFor(owner, repo)
  const { data } = await octokit.request('POST /repos/{owner}/{repo}/check-runs', {
    owner,
    repo,
    name: CHECK_NAME,
    head_sha: headSha,
    status: 'queued',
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
      logger.warn({ owner, repo, runId, err: String(error) }, 'the check still says queued')
    })
  return runId
}

/**
 * Shows on the commit that a review is coming, in a run of its own: another container may finish the
 * one before it at any moment. No review waits for this. Says, once GitHub has the run, whether it
 * is still as it was opened.
 */
export async function queueCheckRun(ref: PrRef, headSha: string): Promise<boolean> {
  if (!hasGithubApp()) return false
  const key = keyOf(ref, headSha)
  const run = createQueuedRun(ref, headSha).catch(withoutCheck(ref, headSha))
  openRuns.set(key, run)
  return (await run) !== null && openRuns.get(key) === run
}

export function beginCheckRun(ref: PrRef, headSha: string): void {
  if (!hasGithubApp()) return
  openRuns.set(
    keyOf(ref, headSha),
    openRunOf(ref, headSha)
      .then((runId) => (runId === null ? startCheckRun(ref, headSha) : markInProgress(ref, runId)))
      .catch(withoutCheck(ref, headSha)),
  )
}

async function sendCompletion(
  { owner, repo }: PrRef,
  headSha: string,
  runId: number | null,
  done: CheckCompletion,
): Promise<void> {
  const octokit = await octokitFor(owner, repo)
  const completed = {
    owner,
    repo,
    status: 'completed' as const,
    conclusion: done.conclusion,
    ...(done.detailsUrl && { details_url: done.detailsUrl }),
  }
  const send = (output: Partial<CheckCompletion['output']> & { title: string; summary: string }) =>
    runId === null
      ? octokit.request('POST /repos/{owner}/{repo}/check-runs', {
          ...completed,
          name: CHECK_NAME,
          head_sha: headSha,
          output,
        })
      : octokit.request('PATCH /repos/{owner}/{repo}/check-runs/{check_run_id}', {
          ...completed,
          check_run_id: runId,
          output,
        })
  try {
    await send(done.output)
  } catch {
    // A rejected annotation (hallucinated path, oversize) must not leave the
    // check hanging in_progress — retry without the annotations.
    const { annotations: _, ...output } = done.output
    await send(output)
  }
}

/**
 * Finishes the check of the commit a review was about: every run that is open for it, since GitHub
 * goes by the newest, or else a new one that is done the moment it exists. Nothing happens while
 * another review of the commit has the last word: that one finishes it.
 */
async function finishRuns({ ref, review, done }: LastWord): Promise<void> {
  const { headSha } = review
  const key = keyOf(ref, headSha)
  const own = openRuns.get(key)
  openRuns.delete(key)
  const runIds = new Set(await findOpenRuns(ref, headSha))
  const ownId = await own
  if (ownId) runIds.add(ownId)
  // Asked after the list was read: a review is in the database before its run is on GitHub, so
  // when no other one is to come, none of these runs is waiting for it.
  if (await isOvertaken(review)) return
  for (const runId of runIds.size > 0 ? runIds : [null]) {
    await sendCompletion(ref, headSha, runId, done)
  }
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
export async function postCompletedCheckRun(
  ref: PrRef,
  review: Review,
  done: CheckCompletion,
): Promise<void> {
  if (!hasGithubApp()) return
  const word: LastWord = { ref, review, done, isRefused: false }
  unsaid.set(review.id, word)
  await inTurn(keyOf(ref, review.headSha), () => say(word))
}

export const completeCheckRun = (ref: PrRef, review: Review, result: CheckResult): Promise<void> =>
  postCompletedCheckRun(ref, review, completionOf(ref, review.headSha, result))

/** Offers GitHub again what it did not take while it was down. */
export async function retryCheckRuns(): Promise<void> {
  for (const word of [...unsaid.values()].filter(({ isRefused }) => isRefused)) {
    const { ref, review } = word
    await inTurn(keyOf(ref, review.headSha), () => say(word)).catch((error: unknown) => {
      logger.warn(
        { ...ref, headSha: review.headSha, err: String(error) },
        'the check is still open',
      )
    })
  }
}
