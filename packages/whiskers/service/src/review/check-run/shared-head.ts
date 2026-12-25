import { getOpenPullRequestsOn } from '../../queries'
import { CHECK_NAME } from '../constants'
import { octokitFor, type PrRef } from '../github'
import type { CheckRun } from './types'

/** GitHub keeps the times of a run in whole seconds. */
const A_SECOND_MS = 1_000

/** A run without a number is from a release before they had one, and may be about any of them. */
export const isAbout = ({ prNumber }: PrRef, { external_id: number }: CheckRun): boolean =>
  !number || number === String(prNumber)

/**
 * GitHub keeps one check for a commit, also where it is the head of several open pull requests, and
 * goes by its newest run. These are the last ones about each of the others that may not be merged:
 * it has a blocker, or nobody has read it.
 */
export async function holdsOnOthers(
  ref: PrRef,
  headSha: string,
  runs: CheckRun[],
): Promise<CheckRun[]> {
  const others = runs.filter((run) => !isAbout(ref, run))
  if (others.length === 0) return []
  const newestFirst = others.toSorted((a, b) => Number(b.id) - Number(a.id))
  const open = await getOpenPullRequestsOn(ref, headSha)
  return open.flatMap((number) => {
    const last = newestFirst.find((run) => run.external_id === String(number))
    return last && last.conclusion !== 'success' ? [last] : []
  })
}

const noteOn = (number: string | null) =>
  `This is about #${number}. It has the same head commit, and GitHub keeps one check for both.`

/**
 * Makes it the newest run of its commit: the last one made, and the last by its times, which is what
 * GitHub's documentation says it goes by. `endedAt` is the end of the run that must not hide it. An
 * open one is finished with the next verdict on its pull request.
 */
export async function sayAgain(
  { owner, repo }: PrRef,
  run: CheckRun,
  endedAt: Date,
): Promise<void> {
  const { external_id: number, head_sha, details_url, conclusion } = run
  const { title, summary, text } = run.output
  const note = noteOn(number)
  const said = summary?.startsWith(note) ? summary : `${note}\n\n${summary ?? ''}`
  // `stale` is GitHub's own word, for a run that was open for two weeks. It takes that from nobody.
  const isEnded = conclusion !== null && String(conclusion) !== 'stale'
  const after = new Date(endedAt.getTime() + A_SECOND_MS).toISOString()
  const octokit = await octokitFor(owner, repo)
  await octokit.request('POST /repos/{owner}/{repo}/check-runs', {
    owner,
    repo,
    name: CHECK_NAME,
    head_sha,
    ...(number && { external_id: number }),
    ...(details_url && { details_url }),
    ...(isEnded
      ? {
          status: 'completed' as const,
          started_at: after,
          completed_at: after,
          conclusion,
          output: { title: title ?? '', summary: said, ...(text && { text }) },
        }
      : {
          status: 'queued' as const,
          output: { title: `#${number} is to be reviewed first`, summary: note },
        }),
  })
}
