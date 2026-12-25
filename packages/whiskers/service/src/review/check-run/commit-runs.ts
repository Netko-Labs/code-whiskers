import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { getOpenPullRequestsOn } from '../../queries'
import { CHECK_NAME } from '../constants'
import { octokitFor, type PrRef } from '../github'
import { STILL_OPEN } from './constants'
import type { CheckRun, SharedHead } from './types'

/** All our runs on a commit, oldest first, also those of workers that stopped or run beside us. */
export async function listRuns({ owner, repo }: PrRef, headSha: string): Promise<CheckRun[]> {
  const octokit = await octokitFor(owner, repo)
  const runs: CheckRun[] = await octokit.paginate(
    'GET /repos/{owner}/{repo}/commits/{ref}/check-runs',
    {
      owner,
      repo,
      ref: headSha,
      check_name: CHECK_NAME,
      app_id: Number(whiskersEnvConfig.github.appId),
      filter: 'all',
      per_page: 100,
    },
  )
  return runs.toSorted((a, b) => Number(a.id) - Number(b.id))
}

/** GitHub merges on either: a `neutral` one must not hide that another pull request is held. */
export const isPassed = ({ conclusion }: Pick<CheckRun, 'conclusion'>): boolean =>
  conclusion === 'success' || conclusion === 'neutral'

/** A run without a number is from a release before they had one, and may be about any of them. */
export const isAbout = ({ prNumber }: PrRef, { external_id: number }: CheckRun): boolean =>
  !number || number === String(prNumber)

export const openRunsOf = (ref: PrRef, runs: CheckRun[]): number[] =>
  runs.filter((run) => run.status !== 'completed' && isAbout(ref, run)).map(({ id }) => Number(id))

/** In milliseconds. */
const endOf = ({ completed_at }: CheckRun): number => Date.parse(completed_at ?? '') || STILL_OPEN

export const lastEndOf = (runs: CheckRun[]): number =>
  Math.max(0, ...runs.map(endOf).filter((end) => end !== STILL_OPEN))

/**
 * What GitHub may show for a commit. It goes by the run that was made last, or by the one that ended
 * last, as its documentation has it: whatever is said must hold for both.
 */
export const shownOf = (runs: CheckRun[]): CheckRun[] => [
  ...runs.slice(-1),
  ...runs.toSorted((a, b) => endOf(a) - endOf(b)).slice(-1),
]

/**
 * GitHub keeps one check for a commit, also where it is the head of several open pull requests.
 * Returns the last run about each of the others, and whether ours is still one of them.
 */
export async function sharersOf(
  ref: PrRef,
  headSha: string,
  runs: CheckRun[],
): Promise<SharedHead> {
  const foreign = runs.filter((run) => !isAbout(ref, run))
  if (foreign.length === 0) return { others: [], isHere: true }
  const open = await getOpenPullRequestsOn(ref, headSha)
  const others = open.flatMap(
    (number) => foreign.findLast((run) => run.external_id === String(number)) ?? [],
  )
  return { others, isHere: open.includes(ref.prNumber) }
}
