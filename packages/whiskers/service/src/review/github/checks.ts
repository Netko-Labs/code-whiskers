import { hasGithubApp } from '../../github-access'
import { CHECK_NAME } from '../constants'
import type { CheckCompletion } from '../types'
import { octokitFor } from './client'
import type { PrRef } from './types'

/** Checks are App-only — under PAT fallback this quietly reports nothing. */
export async function startCheckRun(ref: PrRef, headSha: string): Promise<number | null> {
  if (!hasGithubApp()) return null
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { data } = await octokit.request('POST /repos/{owner}/{repo}/check-runs', {
    owner: ref.owner,
    repo: ref.repo,
    name: CHECK_NAME,
    head_sha: headSha,
    external_id: String(ref.prNumber),
    status: 'in_progress',
  })
  return Number(data.id)
}

/** Whether the reviewer's check on a commit already says this. Without the App there is none to keep. */
export async function isCheckCurrent(
  ref: PrRef,
  headSha: string,
  { conclusion, output }: CheckCompletion,
): Promise<boolean> {
  if (!hasGithubApp()) return true
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/commits/{ref}/check-runs', {
    owner: ref.owner,
    repo: ref.repo,
    ref: headSha,
    check_name: CHECK_NAME,
    filter: 'latest',
  })
  return data.check_runs.some(
    (run) => run.conclusion === conclusion && (run.output.text ?? '') === (output.text ?? ''),
  )
}
