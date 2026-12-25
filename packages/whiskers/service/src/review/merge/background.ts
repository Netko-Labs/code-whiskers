import { type GithubMerge, GithubMergeSchema } from '@code-whiskers/whiskers-domain'
import type { Octokit } from 'octokit'
import { httpStatusOf } from '../../shared/errors'
import type { PrRef } from '../github'
import { MERGE_POLL_MS } from './constants'
import type { MergeOrder } from './types'
import { askTwice } from './utils'

const pullOf = ({ owner, repo, prNumber }: PrRef) => ({ owner, repo, pull_number: prNumber })

async function ask(
  octokit: Octokit,
  ref: PrRef,
  { head, method }: MergeOrder,
): Promise<GithubMerge> {
  try {
    const { data } = await octokit.request(
      'PUT /repos/{owner}/{repo}/pulls/{pull_number}/merge-async',
      {
        ...pullOf(ref),
        sha: head,
        merge_action: 'default',
        ...(method && { merge_method: method }),
        request: { retries: 0 },
      },
    )
    return GithubMergeSchema.parse(data)
  } catch (error) {
    if (httpStatusOf(error) !== 409) throw error
    // One runs already: somebody asked before us, or we did and the answer got lost.
    const { response } = error as { response?: { data?: unknown } }
    return GithubMergeSchema.parse(response?.data)
  }
}

async function follow(octokit: Octokit, ref: PrRef, uuid: string): Promise<GithubMerge> {
  const { data } = await octokit.request(
    'GET /repos/{owner}/{repo}/pulls/{pull_number}/merge-async/{uuid}',
    { ...pullOf(ref), uuid, request: { retries: 0 } },
  )
  return GithubMergeSchema.parse(data)
}

/**
 * Has GitHub merge a pull request with every open layer below it, all or none, or put them into the
 * merge queue where the branch has one. Follows that until it is decided or time is up: what is
 * `pending` then goes on without us.
 */
export async function mergeInBackground(
  octokit: Octokit,
  ref: PrRef,
  order: MergeOrder,
): Promise<GithubMerge> {
  let merge = await askTwice(() => ask(octokit, ref, order))
  const uuid = merge.details.uuid ?? merge.uuid
  while (uuid && merge.status === 'pending' && Date.now() + MERGE_POLL_MS < order.until) {
    await Bun.sleep(MERGE_POLL_MS)
    merge = await follow(octokit, ref, uuid).catch(() => merge)
  }
  return merge
}
