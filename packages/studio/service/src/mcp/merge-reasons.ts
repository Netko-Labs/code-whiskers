import type { LoopReadiness } from '@code-whiskers/studio-domain'
import { UNREAD_STATUSES } from './constants'
import { whatIsUnread } from './gap'
import { named, namesBelow } from './stack'

export const redCi = ({ failingChecks }: LoopReadiness) => `CI is failing${named(failingChecks)}`

/** Why nothing merges, whatever the review said. */
export function whyShut({ pullState }: LoopReadiness): string {
  if (pullState === 'merged') return 'the pull request is merged already'
  if (pullState === 'draft') return 'the pull request is a draft'
  if (pullState === 'closed') return 'the pull request is closed'
  // An older worker leaves out which of the two it is.
  return 'the pull request is closed or a draft'
}

/** Why a reviewed head may not be merged now, as far as it goes by itself; null when it may. */
export function whyNot(readiness: LoopReadiness): string | null {
  const { ci, pendingChecks, incomplete } = readiness
  if (!readiness.isOpen) return whyShut(readiness)
  if (readiness.verdict !== 'mergeable') {
    return `the verdict is ${readiness.verdict}${incomplete ? `, and ${whatIsUnread(incomplete)}` : ''}`
  }
  if (ci === 'failing') return redCi(readiness)
  if (ci === 'pending' && pendingChecks?.length) return `CI is still running${named(pendingChecks)}`
  if (ci === 'pending') {
    return 'CI has not begun on this commit or is still running; ask again in a minute'
  }
  if (ci === 'green' || ci === 'none') return null
  return `GitHub says something on this commit is failing or still running, but not what (${UNREAD_STATUSES})`
}

/** Why it may be, and by whom; what CI is known from is never left out, nor what goes in with it. */
export function whyReady(
  { ci, canReadStatuses, stack }: LoopReadiness,
  isAgentAllowed: boolean,
): string {
  const seen = ci === 'none' ? 'no CI on this commit' : 'CI green'
  const known =
    canReadStatuses === false ? `${seen} by check runs alone (${UNREAD_STATUSES})` : seen
  const below = namesBelow(stack)
  const others = below && `; merging it also merges ${below} below it`
  return isAgentAllowed
    ? `mergeable, ${known}, and this repository lets agents merge${others}`
    : `mergeable and ${known}, but a person merges in this repository${others}`
}
