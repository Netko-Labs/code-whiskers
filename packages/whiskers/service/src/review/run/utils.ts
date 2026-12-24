import type { GithubPullRequest, PullRequest, Review } from '@code-whiskers/whiskers-domain'
import type { PullRequestFacts, ReviewPush, ReviewUsage } from '../../mutations'
import type { TokenTally } from '../../shared/llm'
import type { PrHead, PrRef } from '../github'

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export const refOf = ({ owner, repo, prNumber }: PrRef): PrRef => ({ owner, repo, prNumber })

export const refOfPull = ({ owner, repo, number }: PullRequest): PrRef => ({
  owner,
  repo,
  prNumber: number,
})

export function factsOf(
  github: GithubPullRequest,
  installationId: number | null = null,
): PullRequestFacts {
  const { base, head } = github
  const [owner = '', repo = ''] = base.repo.full_name.split('/')
  return {
    owner,
    repo,
    number: github.number,
    repositoryId: base.repo.id ?? null,
    installationId,
    title: github.title,
    author: github.user?.login ?? null,
    state: github.merged_at ? 'merged' : github.state,
    isDraft: github.draft,
    baseRef: base.ref,
    headRef: head.ref,
    headSha: head.sha,
    openedAt: github.created_at ?? null,
    closedAt: github.closed_at ?? null,
    mergedAt: github.merged_at ?? null,
    updatedAt: github.updated_at,
  }
}

export const headOf = ({ base, head, ...github }: GithubPullRequest): PrHead => ({
  sha: head.sha,
  baseSha: base.sha,
  branch: head.ref,
  sameRepo: head.repo?.full_name === base.repo.full_name,
  state: github.state,
  title: github.title,
  body: github.body ?? '',
  author: github.user?.login ?? null,
  additions: github.additions,
  deletions: github.deletions,
})

/** The push GitHub describes, as a review row names it. */
export const pushOf = (pull: PullRequest, github: GithubPullRequest): ReviewPush => ({
  ...refOfPull(pull),
  repositoryId: pull.repositoryId,
  installationId: pull.installationId,
  headSha: github.head.sha,
  headRef: github.head.ref,
  title: github.title,
  author: github.user?.login ?? null,
  additions: github.additions,
  deletions: github.deletions,
})

/** Before any model was called nothing is known about the spend, which is not the same as free. */
export const usageOf = (tokens: TokenTally): ReviewUsage =>
  tokens.calls === 0
    ? {}
    : {
        inputTokens: tokens.input,
        cachedInputTokens: tokens.cachedInput,
        outputTokens: tokens.output,
        reasoningTokens: tokens.reasoning,
        turns: tokens.turns || null,
        costUsd: tokens.costUsd,
        verifyModel: tokens.verifyModel,
      }

export const asksForWholeDiff = ({ diffScope }: Review): boolean => diffScope === 'full'
