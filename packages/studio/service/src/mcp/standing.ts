import type { LoopStatus } from '@code-whiskers/studio-domain'
import { isSameCommit, shortSha, withoutStop } from './utils'
import { NEXT_IN_STATE, NEXT_ON_VERDICT, STANDING } from './values'

/** Where the newest push stands: "abc1234 is being reviewed." */
export function standingOf({ head, state, error, verdict }: LoopStatus): string {
  const push = head ? shortSha(head) : 'The newest push'
  const detail = state === 'completed' ? verdict : error
  return `${push} ${STANDING[state]}${detail ? `: ${withoutStop(detail)}` : ''}.`
}

export function nextStep(status: LoopStatus): string {
  const { pr, state, head, verdict } = status
  if (state === 'none' && !head) {
    return `No push to ${pr} is known yet: check the number, or call wait_for_review if you just opened it.`
  }
  const next =
    state === 'completed'
      ? (NEXT_ON_VERDICT[verdict ?? ''] ?? 'Read get_findings.')
      : NEXT_IN_STATE[state]
  return `${standingOf(status)} ${next}`
}

/**
 * Whether the last finished review speaks for the newest push. One that was asked for since took its
 * place, also while it waits and after it broke: with a new base branch it is about another diff.
 */
export const hasVerdict = ({ state }: LoopStatus): boolean =>
  state === 'completed' || state === 'closed'

/** What to know before acting on the review of `reviewedHead`; null when nothing came after it. */
export function noteOn(status: LoopStatus, reviewedHead: string): string | null {
  if (status.head && !isSameCommit(status.head, reviewedHead)) {
    return `this is the review of ${shortSha(reviewedHead)}, not of the newest push. ${nextStep(status)}`
  }
  if (status.state === 'queued' || status.state === 'running') {
    return 'this commit is being reviewed once more; wait_for_review returns the new round.'
  }
  if (!hasVerdict(status)) {
    return `this commit was to be reviewed once more, so this verdict no longer counts. ${nextStep(status)}`
  }
  return status.state === 'closed' ? 'the pull request is closed.' : null
}

/** Why a merge has to wait for the newest push, as the end of "Not merged: …". */
export function holdOf(status: LoopStatus | null): string {
  if (!status || status.state === 'completed') return 'the newest push has not been reviewed yet'
  const why = status.error ? ` (${withoutStop(status.error)})` : ''
  const way = status.state === 'failed' ? '; request_review asks for another attempt' : ''
  return `the newest push ${STANDING[status.state]}${why}${way}`
}

/** The verdict, round and counts are of `reviewed_head`, which may be behind `head`. */
export function statusReport(status: LoopStatus) {
  return {
    pr: status.pr,
    state: status.state,
    head: status.head,
    started_at: status.startedAt,
    ended_at: status.endedAt,
    error: status.error,
    reviewed_head: status.reviewedHead,
    verdict: status.verdict,
    round: status.round,
    blockers: status.blockers,
    suggestions: status.suggestions,
    next: nextStep(status),
  }
}
