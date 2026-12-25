import { hasGithubApp } from '../../github-access'
import type { PrRef } from '../github'
import type { CheckCompletion } from '../types'
import { isAbout, isPassed, listRuns, openRunsOf, sharersOf, shownOf } from './commit-runs'

/**
 * Whether this is our last word on a pull request and the check shows what it should: the last word
 * on one of the open pull requests with that head, a green one only if all of them may be merged.
 * Without the App there is no check.
 */
export async function isCheckCurrent(
  ref: PrRef,
  headSha: string,
  { conclusion, output }: CheckCompletion,
): Promise<boolean> {
  if (!hasGithubApp()) return true
  const runs = await listRuns(ref, headSha)
  const own = runs.findLast((run) => isAbout(ref, run))
  if (!own || openRunsOf(ref, runs).length > 0) return false
  if (own.conclusion !== conclusion || (own.output.text ?? '') !== (output.text ?? '')) return false
  const { others } = await sharersOf(ref, headSha, runs)
  const words = [own, ...others]
  const isClear = words.every(isPassed)
  return shownOf(runs).every((run) => words.includes(run) && isPassed(run) === isClear)
}
