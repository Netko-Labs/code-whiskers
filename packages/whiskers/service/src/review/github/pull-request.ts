import { withPlainPaths } from '../chunk'
import { diffFromFiles } from '../files-diff'
import type { HttpFailure } from '../types'
import { octokitFor } from './client'
import type { PrHead, PrRef } from './types'

export async function fetchPrHead({ owner, repo, prNumber }: PrRef): Promise<PrHead> {
  const octokit = await octokitFor(owner, repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
    owner,
    repo,
    pull_number: prNumber,
  })
  return {
    sha: data.head.sha,
    baseSha: data.base.sha,
    branch: data.head.ref,
    sameRepo: data.head.repo?.full_name === data.base.repo.full_name,
    state: data.state,
    title: data.title,
    body: data.body ?? '',
    author: data.user?.login ?? null,
    additions: data.additions,
    deletions: data.deletions,
  }
}

export async function fetchPrHeadSha(ref: PrRef): Promise<string> {
  return (await fetchPrHead(ref)).sha
}

/**
 * The PR's unified diff. GitHub refuses the `.diff` format past 300 files or 20k lines (406
 * `too_large`); the paginated file list still carries each file's patch, so the diff is rebuilt
 * from that instead.
 */
export async function fetchPrDiff({ owner, repo, prNumber }: PrRef): Promise<string> {
  const octokit = await octokitFor(owner, repo)
  try {
    const { data } = await octokit.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', {
      owner,
      repo,
      pull_number: prNumber,
      mediaType: { format: 'diff' },
    })
    return withPlainPaths(data as unknown as string)
  } catch (error) {
    if ((error as HttpFailure | null)?.status !== 406) throw error
    const files = await octokit.paginate('GET /repos/{owner}/{repo}/pulls/{pull_number}/files', {
      owner,
      repo,
      pull_number: prNumber,
      per_page: 100,
    })
    return diffFromFiles(
      files.map((f) => ({
        filename: f.filename,
        status: f.status,
        previousFilename: f.previous_filename,
        patch: f.patch,
        changes: f.changes,
      })),
    )
  }
}

export async function fetchFileAtRef(
  { owner, repo }: Omit<PrRef, 'prNumber'> & { prNumber?: number },
  path: string,
  gitRef: string,
): Promise<string> {
  const octokit = await octokitFor(owner, repo)
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/contents/{path}', {
    owner,
    repo,
    path,
    ref: gitRef,
  })
  const { content, encoding } = data as { content?: string; encoding?: string }
  if (!content || encoding !== 'base64') throw new Error(`unreadable file at ${path}@${gitRef}`)
  return Buffer.from(content, 'base64').toString('utf8')
}
