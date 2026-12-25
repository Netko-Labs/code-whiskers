import { SECOND_MS } from '../../shared/time'
import { CHECK_NAME } from '../constants'
import { octokitFor, type PrRef, startCheckRun } from '../github'
import type { CheckCompletion } from '../types'
import { isPassed, lastEndOf, sharersOf } from './commit-runs'
import { sayAgain } from './say-again'
import type { CheckRun, CheckSubject, SharedHead } from './types'
import { inSeconds } from './utils'

/** Ends a run, or adds one that is done the moment it exists. */
export async function sendCompletion(
  { owner, repo, prNumber }: CheckSubject,
  headSha: string,
  runId: number | null,
  done: CheckCompletion,
  endedAt?: Date,
): Promise<void> {
  const octokit = await octokitFor(owner, repo)
  const completed = {
    owner,
    repo,
    status: 'completed' as const,
    conclusion: done.conclusion,
    ...(endedAt && { completed_at: inSeconds(endedAt) }),
    ...(done.detailsUrl && { details_url: done.detailsUrl }),
  }
  const send = (output: Partial<CheckCompletion['output']> & { title: string; summary: string }) =>
    runId === null
      ? octokit.request('POST /repos/{owner}/{repo}/check-runs', {
          ...completed,
          name: CHECK_NAME,
          head_sha: headSha,
          ...(prNumber !== null && { external_id: String(prNumber) }),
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

/** What has to stay in sight when this is said: another pull request that may not be merged yet. */
function aboveOf({ others, isHere }: SharedHead, isGreen: boolean): CheckRun | undefined {
  const hold = others.find((run) => !isPassed(run))
  if (isHere) return isGreen ? hold : undefined
  return hold ?? others[0]
}

/**
 * Says how a commit stands for one pull request: ends the runs that are open for it, or adds one.
 * The run GitHub shows is then the last word on one of the open pull requests with this head, and a
 * green one only if all of them may be merged.
 */
export async function finish(
  ref: PrRef,
  headSha: string,
  runs: CheckRun[],
  openIds: number[],
  done: CheckCompletion,
): Promise<void> {
  const isGreen = done.conclusion === 'success'
  const shared = await sharersOf(ref, headSha, runs)
  // On a commit that is not its head any more, nobody misses a word on it.
  if (!shared.isHere && openIds.length === 0) return
  const above = aboveOf(shared, isGreen)
  // The times of a check have whole seconds.
  const next = lastEndOf(runs) + SECOND_MS
  if (above) {
    const ids = openIds.length > 0 ? openIds : [await startCheckRun(ref, headSha)]
    const endedAt = Math.max(Date.now(), next)
    // Before this one ends, so that it is never in sight.
    await sayAgain(ref, above, new Date(endedAt + SECOND_MS))
    for (const id of ids) await sendCompletion(ref, headSha, id, done, new Date(endedAt))
    return
  }
  // The newest run stays on top: that is right if it is one of these, or says as much of another.
  const newest = runs.at(-1)
  const isInSight =
    !newest ||
    openIds.some((id) => id >= Number(newest.id)) ||
    (shared.others.includes(newest) && isPassed(newest) === isGreen)
  const ids = openIds.length > 0 && isInSight ? openIds : [...openIds, null]
  const endedAt = next > Date.now() ? new Date(next) : undefined
  for (const id of ids) await sendCompletion(ref, headSha, id, done, endedAt)
}
