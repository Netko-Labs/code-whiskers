import { createLogger } from '@code-whiskers/logger'
import {
  type LoopReadiness,
  LoopReadinessSchema,
  type LoopReview,
  type LoopReviewRequest,
  LoopReviewRequestSchema,
  LoopReviewSchema,
  type LoopStatus,
  LoopStatusSchema,
  type MergeBrief,
  MergeBriefSchema,
} from '@code-whiskers/studio-domain'
import {
  fetchWhiskers,
  WHISKERS_GITHUB_TIMEOUT_MS,
  WHISKERS_REFUSED_TOKEN,
  type WhiskersRequest,
} from '../whiskers'
import type {
  LoopMerge,
  LoopReply,
  PrRef,
  RawAnswer,
  ReviewAndStatus,
  WorkerAnswer,
  WorkerFailure,
} from './types'
import { nameOf, textIn } from './utils'

const logger = createLogger('studio-mcp')

const UNKNOWN_SHAPE: WorkerFailure = {
  error: 'whiskers answered in an unknown shape',
  isPassing: false,
}
/** It lacks a route, since the two apps are deployed one after the other, or it is being replaced. */
const UPDATING: WorkerFailure = {
  error: 'whiskers is being updated; try again in a few minutes',
  isPassing: false,
}

/** Status and JSON as whiskers sent them, or `null` when it did not answer. */
async function askWhiskers(path: string, request?: WhiskersRequest): Promise<RawAnswer | null> {
  try {
    const response = await fetchWhiskers(path, request)
    return { status: response.status, body: await response.json().catch(() => null) }
  } catch (error) {
    logger.warn({ err: error, path }, 'whiskers did not answer a coding agent')
    return null
  }
}

/** The same for what whiskers answers only after GitHub did. */
const askThroughWhiskers = (path: string, body?: object) =>
  askWhiskers(path, { body, timeoutMs: WHISKERS_GITHUB_TIMEOUT_MS })

function failureOf(answer: RawAnswer | null): WorkerFailure {
  if (!answer) return { error: 'whiskers does not answer right now', isPassing: true }
  if (answer.status === 401) return { error: WHISKERS_REFUSED_TOKEN, isPassing: false }
  return {
    error: textIn(answer.body, 'error') ?? `whiskers answered ${answer.status}`,
    // 501 is a worker without its GitHub App: a person has to set that up.
    isPassing: answer.status >= 500 && answer.status !== 501,
  }
}

/** Where the newest push stands; `sha` is a commit the agent pushed, in case it is newer. */
export async function fetchLoopStatus(pr: PrRef, sha?: string): Promise<WorkerAnswer<LoopStatus>> {
  const query = new URLSearchParams({ pr: nameOf(pr), ...(sha ? { sha } : {}) })
  const answer = await askWhiskers(`/internal/loop/status?${query}`)
  if (answer?.status === 404) return UPDATING
  if (answer?.status !== 200) return failureOf(answer)
  const parsed = LoopStatusSchema.safeParse(answer.body)
  return parsed.success ? { value: parsed.data } : UNKNOWN_SHAPE
}

/** The finished review of `sha`, else the latest one; `null` when the pull request has none. */
export async function fetchLoopReview(
  pr: PrRef,
  sha?: string | null,
): Promise<WorkerAnswer<LoopReview | null>> {
  const query = sha ? `?${new URLSearchParams({ sha })}` : ''
  const answer = await askWhiskers(`/v1/reviews/pr/${pr.owner}/${pr.repo}/${pr.number}${query}`)
  if (answer?.status === 404) return { value: null }
  if (answer?.status !== 200) return failureOf(answer)
  const parsed = LoopReviewSchema.safeParse(answer.body)
  return parsed.success ? { value: parsed.data } : UNKNOWN_SHAPE
}

/** Where the newest push stands, and the finished review that answer speaks of. */
export async function fetchReviewAndStatus(pr: PrRef): Promise<ReviewAndStatus> {
  const status = await fetchLoopStatus(pr)
  const sha = 'error' in status ? null : status.value.reviewedHead
  return { status, review: await fetchLoopReview(pr, sha) }
}

/** Asks for the newest push to be reviewed again; whiskers refuses unless its review failed. */
export async function postLoopReviewRequest(pr: PrRef): Promise<WorkerAnswer<LoopReviewRequest>> {
  const answer = await askThroughWhiskers('/internal/loop/review', { pr: nameOf(pr) })
  if (answer?.status === 404) return UPDATING
  if (answer?.status !== 200) return failureOf(answer)
  const parsed = LoopReviewRequestSchema.safeParse(answer.body)
  return parsed.success ? { value: parsed.data } : UNKNOWN_SHAPE
}

/** Posts on the PR thread through the GitHub App, labelled as the agent; the PR stays the record. */
export async function postLoopReply(body: LoopReply): Promise<WorkerAnswer<{ url: string }>> {
  const answer = await askThroughWhiskers('/internal/loop/reply', body)
  if (answer?.status === 503) return UPDATING
  if (answer?.status !== 200) return failureOf(answer)
  const url = textIn(answer.body, 'url')
  return url ? { value: { url } } : UNKNOWN_SHAPE
}

/** Asks whiskers to merge (or turn on auto-merge); GitHub's answer comes back as the reason. */
export async function postLoopMerge(body: LoopMerge): Promise<WorkerAnswer<object>> {
  const answer = await askThroughWhiskers('/internal/loop/merge', body)
  if (answer?.status !== 200 || textIn(answer.body, 'error')) return failureOf(answer)
  return { value: answer.body as object }
}

/** Verdict on the current head plus everyone else's CI; `null` before the first review. */
export async function fetchReadiness(pr: PrRef): Promise<WorkerAnswer<LoopReadiness | null>> {
  const query = new URLSearchParams({ pr: nameOf(pr) })
  const answer = await askThroughWhiskers(`/internal/loop/readiness?${query}`)
  if (answer?.status === 404) return { value: null }
  if (answer?.status !== 200) return failureOf(answer)
  const parsed = LoopReadinessSchema.safeParse(answer.body)
  return parsed.success ? { value: parsed.data } : UNKNOWN_SHAPE
}

export async function fetchMergeBrief(pr: PrRef): Promise<WorkerAnswer<MergeBrief | null>> {
  const answer = await askWhiskers(`/v1/reviews/pr/${pr.owner}/${pr.repo}/${pr.number}/brief`)
  if (answer?.status === 404) return { value: null }
  if (answer?.status !== 200) return failureOf(answer)
  const parsed = MergeBriefSchema.safeParse(answer.body)
  return parsed.success ? { value: parsed.data } : UNKNOWN_SHAPE
}
