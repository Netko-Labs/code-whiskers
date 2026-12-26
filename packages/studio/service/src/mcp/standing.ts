import type { LoopStatus } from '@code-whiskers/studio-domain'
import { isFillable, personMayAsk, whatIsUnread } from './gap'
import { isSameCommit, shortSha, textIn, withoutStop } from './utils'
import {
  FAILED_TOO_OFTEN,
  FIXED_UNCHECKED,
  NEXT_IN_STATE,
  NEXT_ON_LAYER,
  NEXT_ON_VERDICT,
  STANDING,
} from './values'

/** Where the newest push stands: "abc1234 is being reviewed." */
export function standingOf({ head, state, error, verdict }: LoopStatus): string {
  const push = head ? shortSha(head) : 'The newest push'
  const detail = state === 'completed' ? verdict : error
  return `${push} ${STANDING[state]}${detail ? `: ${withoutStop(detail)}` : ''}.`
}

/** "0 blockers" is not "nothing left" while part of the change got no answer. */
function nextOnVerdict(status: LoopStatus): string {
  const { verdict, blockers, incomplete, mayAskAgain, openLayersBelow = 0 } = status
  if (verdict === 'mergeable' && openLayersBelow > 0) return NEXT_ON_LAYER
  const next = NEXT_ON_VERDICT[verdict ?? ''] ?? 'Read get_findings.'
  if (verdict === 'needs_human') return next
  // Where everything was read, only a blocker nobody could check is worth asking about again.
  if (!isFillable(incomplete)) return mayAskAgain ? `${next} ${FIXED_UNCHECKED}` : next
  const unread = whatIsUnread(incomplete)
  if (blockers > 0) return `${next} Of this one ${unread}, so the next review reads everything.`
  const ask =
    mayAskAgain === false
      ? 'stop, a person has to look at why'
      : 'call request_review, then wait_for_review'
  return `Nothing blocks in what was read, but ${unread}: ${ask}.`
}

const isFailedForGood = ({ state, mayAskAgain }: LoopStatus): boolean =>
  state === 'failed' && mayAskAgain === false

export function nextStep(status: LoopStatus): string {
  const { pr, state, head } = status
  if (state === 'none' && !head) {
    return `No push to ${pr} is known yet: check the number, or call wait_for_review if you just opened it.`
  }
  if (isFailedForGood(status)) return `${standingOf(status)} ${FAILED_TOO_OFTEN}`
  const next = state === 'completed' ? nextOnVerdict(status) : NEXT_IN_STATE[state]
  return `${standingOf(status)} ${next}`
}

/**
 * What is left to do about a finding an agent calls fixed; in general while its push is unknown.
 * `finding` is what the review of the newest push says of it.
 */
export function nextAfterFixed(status: LoopStatus | null, finding: object | null = null): string {
  if (status?.state === 'completed' && status.head) {
    const sha = shortSha(status.head)
    const because = (reason: string | null) => (reason ? ` (${withoutStop(reason)})` : '')
    const unchecked = textIn(finding, 'not_checked')
    const seen = unchecked
      ? `, but this finding could not be checked${because(unchecked)}`
      : ` and leaves this finding open${because(textIn(finding, 'still_missing'))}`
    const ask =
      status.verdict === 'needs_human' || status.mayAskAgain === false
        ? personMayAsk(status.botHandle)
        : 'call request_review, then wait_for_review'
    const overlooked = unchecked ? ask : 'reply with kind "disagree" and name the file and line'
    return `${sha} is reviewed${seen}, and no newer push has arrived. Push the fix if you have not, then call wait_for_review with its commit. If ${sha} has the fix already, ${overlooked}.`
  }
  const rule = 'Your reply closes nothing by itself; the review of the push that has the fix does.'
  return `${rule} ${status?.head ? nextStep(status) : 'Call wait_for_review with that commit.'}`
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
    return 'this commit is being reviewed once more; wait_for_review returns the new verdict.'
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
  const said = `the newest push ${STANDING[status.state]}${why}`
  if (isFailedForGood(status)) return `${said}, and a person has to look at why`
  return status.state === 'failed' ? `${said}; request_review asks for another attempt` : said
}

/**
 * The verdict, round and counts are of `reviewed_head`, which may be behind `head`. Without one
 * nobody has looked yet, and "0 blockers" would say that somebody did.
 */
export function statusReport(status: LoopStatus) {
  const isCounted = status.reviewedHead !== null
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
    blockers: isCounted ? status.blockers : null,
    suggestions: isCounted ? status.suggestions : null,
    ...(status.incomplete && { incomplete: status.incomplete }),
    ...(status.remarks?.length && { remarks: status.remarks }),
    next: nextStep(status),
  }
}
