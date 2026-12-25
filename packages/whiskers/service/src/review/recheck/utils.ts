import { MAX_REMARKS } from '../constants'
import { shareByNeed } from '../long-text'
import type { PriorThread, ReviewedFinding, ThreadReply } from '../types'
import { MAX_CLAIM_CHARS, MAX_WORDS_CHARS } from './constants'
import type { AskedBlocker, LetGo, Ruling } from './types'

/** A coding agent said that it is fixed or wrong, and nobody has told it what the code says. */
export function isWaitedFor(thread: PriorThread): boolean {
  return thread.agentReplies?.some(({ isWaiting }) => isWaiting) ?? false
}

export const isLetGo = (ruling: Ruling): ruling is LetGo =>
  ruling.outcome === 'fixed' || ruling.outcome === 'withdrawn'

/** Why nobody could look, for each blocker of an earlier round that stays open for want of it. */
export function uncheckedReasons(
  findings: Pick<ReviewedFinding, 'recheck' | 'recheckReason'>[],
): string[] {
  return findings.flatMap(({ recheck, recheckReason }) =>
    recheck === 'unchecked' ? [recheckReason ?? ''] : [],
  )
}

/** A blocker as the question puts it: what it is held to comes before what may be long. */
export function claimText({ title, body, suggestion, doneWhen }: AskedBlocker['claim']): string {
  return [title, doneWhen && `Done when: ${doneWhen}`, body, suggestion && `Fix: ${suggestion}`]
    .filter(Boolean)
    .join('\n')
    .slice(0, MAX_CLAIM_CHARS)
}

/** Anybody may write as much as GitHub takes on a conversation; the question quotes the beginning. */
export const quoted = (text: string): string => text.slice(0, MAX_WORDS_CHARS)

/** What people wrote under it, oldest first: who gives a reason may say or ask something after it. */
export function remarksUnder({ remarks = [] }: PriorThread): ThreadReply[] {
  const last = remarks.slice(-MAX_REMARKS)
  const rooms = shareByNeed(
    last.map(({ body }) => body.length),
    MAX_WORDS_CHARS,
  )
  return last.map(({ author, body }, at) => ({ author, body: body.slice(0, rooms[at]) }))
}
