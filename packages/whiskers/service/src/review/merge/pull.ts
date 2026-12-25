import type { Octokit } from 'octokit'
import type { PrRef } from '../github'
import type { MergeablePull } from './types'

export const askPull = async (octokit: Octokit, { owner, repo, prNumber }: PrRef) =>
  (
    await octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
      owner,
      repo,
      pull_number: prNumber,
    })
  ).data

export const mergeablePull = (pull: Awaited<ReturnType<typeof askPull>>): MergeablePull => ({
  state: pull.state,
  isDraft: pull.draft ?? false,
  mergeable: pull.mergeable,
  mergeableState: pull.mergeable_state,
  headSha: pull.head.sha,
})

/** The commit a pull request was merged as, or null when it is not, or GitHub does not say. */
export async function mergeCommitOf(octokit: Octokit, ref: PrRef): Promise<string | null> {
  try {
    const pull = await askPull(octokit, ref)
    return pull.merged ? pull.merge_commit_sha : null
  } catch {
    return null
  }
}
