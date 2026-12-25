import type { GithubPullRequest, PullRequest, Review } from '@code-whiskers/whiskers-domain'
import { DrizzleQueryError } from 'drizzle-orm'
import type { PullRequestFacts, ReviewPush, ReviewUsage, StoredRound } from '../../mutations'
import { messageOf } from '../../shared/errors'
import type { TokenTally } from '../../shared/llm'
import { unreadPaths } from '../coverage'
import { failureReasonOf, isFromGithub } from '../failures'
import type { PrHead, PrRef } from '../github'
import type { PipelineResult } from '../pipeline'

/**
 * Why a review broke, for the pull request to read: a failed query quotes our tables and rows, and
 * GitHub sends a whole web page while it is down.
 */
export function reasonOf(error: unknown): string {
  if (error instanceof DrizzleQueryError) {
    return 'the reviewer could not read or write its own database'
  }
  return isFromGithub(error) ? failureReasonOf(error) : messageOf(error)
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
    stackNumber: github.stack?.number ?? null,
    stackPosition: github.stack?.position ?? null,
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

/** The same without GitHub's word: what its row holds, for the console to show. */
export const knownPushOf = (ref: PrRef, headSha: string, pull: PullRequest | null): ReviewPush => ({
  ...ref,
  headSha,
  ...(pull && {
    repositoryId: pull.repositoryId,
    installationId: pull.installationId,
    headRef: pull.headRef,
    title: pull.title,
    author: pull.author,
  }),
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

/** A weighed round as its row keeps it. */
export const roundOf = ({
  report,
  merged,
  loop,
  answered,
  deltaFrom,
  memoryApplied,
  memorySkipped,
  readChange,
}: PipelineResult): StoredRound => ({
  loopVerdict: loop.verdict,
  round: loop.round,
  fixedSinceLastRound: loop.fixedFingerprints,
  withdrawnSinceLastRound: loop.withdrawnFingerprints,
  answered,
  unreadFiles: unreadPaths(report.coverage),
  remarks: report.remarks ?? [],
  memoryApplied,
  memorySkipped,
  summary: merged.summary,
  model: report.model,
  deltaFrom,
  readChange,
})

/** Read and paid for by a worker that was gone before everybody had heard: it is only to be told. */
export const isWeighed = ({ loopVerdict }: Review): boolean => loopVerdict !== null
