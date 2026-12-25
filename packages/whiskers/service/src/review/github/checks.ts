import { hasGithubApp } from '../../github-access'
import { CHECK_NAME } from '../constants'
import { octokitFor } from './client'
import type { PrRef } from './types'

/** Checks are App-only — under PAT fallback this quietly reports nothing. */
export async function startCheckRun(
  ref: PrRef,
  headSha: string,
  detailsUrl?: string,
): Promise<number | null> {
  if (!hasGithubApp()) return null
  const octokit = await octokitFor(ref.owner, ref.repo)
  const { data } = await octokit.request('POST /repos/{owner}/{repo}/check-runs', {
    owner: ref.owner,
    repo: ref.repo,
    name: CHECK_NAME,
    head_sha: headSha,
    external_id: String(ref.prNumber),
    status: 'in_progress',
    ...(detailsUrl && { details_url: detailsUrl }),
  })
  return Number(data.id)
}
