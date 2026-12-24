import type { WhiskersReviewVerdict } from '@/integrations/whiskers'
import type { VerdictLook } from './types'
import {
  DEFAULT_DEPLOY_ENVIRONMENT,
  DEPLOY_SHA_VARIABLE,
  REVIEW_FAILED,
  REVIEW_IN_FLIGHT,
  VERDICT_LOOKS,
} from './values'

/**
 * One line a deploy step can run as is, with the project's client key in it. The version is the
 * commit the build names, so the worker reads its commits without being told the commit again.
 */
export function deployCurl(
  origin: string,
  projectId: string,
  publicKey: string,
  environment = DEFAULT_DEPLOY_ENVIRONMENT,
): string {
  const body = `{"version":"$${DEPLOY_SHA_VARIABLE}","environment":"${environment}"}`
  return [
    `curl -fsS -X POST ${origin}/api/${projectId}/deploys`,
    `-H "Authorization: DSN ${publicKey}"`,
    `-H "Content-Type: application/json"`,
    `-d "${body.replaceAll('"', '\\"')}"`,
  ].join(' ')
}

export const shortSha = (sha: string): string => sha.slice(0, 7)

/** The first line, less the `(#421)` a squash merge ends it with when that number is shown beside it. */
export function commitSubject(message: string, prNumber: number | null = null): string {
  const subject = message.split('\n', 1)[0] ?? message
  const suffix = ` (#${prNumber})`
  return prNumber !== null && subject.endsWith(suffix) ? subject.slice(0, -suffix.length) : subject
}

export const commitUrl = (repository: string, sha: string): string =>
  `https://github.com/${repository}/commit/${sha}`

export const pullUrl = (repository: string, prNumber: number): string =>
  `https://github.com/${repository}/pull/${prNumber}`

/** The reviewer's verdict reads as a status; a review still running or lost says so instead. */
export function verdictLook(review: WhiskersReviewVerdict): VerdictLook {
  if (review.verdict) return VERDICT_LOOKS[review.verdict] ?? REVIEW_IN_FLIGHT
  return review.status === 'failed' ? REVIEW_FAILED : REVIEW_IN_FLIGHT
}
