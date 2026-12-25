import type { Finding, FindingAnswer } from '@code-whiskers/whiskers-domain'
import { isBotLogin } from '../../shared/bot'
import type { PriorClaim, PriorThread } from '../types'
import { isSameFinding } from './similar'

const COMMENT_ID = /discussion_r(\d+)/

/** The review comment a link points at. */
export function commentIdOf(url: string | null | undefined): string | undefined {
  return COMMENT_ID.exec(url ?? '')?.[1]
}

export function threadClaim(thread: PriorThread): PriorClaim {
  return { file: thread.path, line: thread.line, title: thread.title }
}

/** Whether a stored finding is the one this thread was opened for. */
export function isRowOf(row: Finding, thread: PriorThread): boolean {
  const comment = commentIdOf(row.threadUrl)
  if (comment) return comment === commentIdOf(thread.url)
  return row.fingerprint && thread.fingerprint
    ? row.fingerprint === thread.fingerprint
    : isSameFinding(row, threadClaim(thread))
}

/**
 * The ids of a review's findings that the bot has withdrawn on their conversation since. It does so
 * for a coding agent's objection, between two reviews: none has named them yet.
 */
export function withdrawnSince(rows: Finding[], threads: PriorThread[]): string[] {
  const withdrawn = threads.filter((thread) => thread.isWithdrawn)
  return rows.flatMap((row) =>
    row.fingerprint && withdrawn.some((thread) => isRowOf(row, thread)) ? [row.fingerprint] : [],
  )
}

/**
 * How a finding was answered on its conversation, which is gone with its comment, and by whom. The
 * bot is nobody: it closes one for somebody else.
 */
export function answerOn(
  thread: PriorThread | undefined,
  botHandle: string,
): Pick<FindingAnswer, 'how' | 'by'> {
  if (!thread) return { how: 'gone', by: null }
  const {
    isWithdrawn,
    isResolved,
    closedBy = null,
    downvotedBy,
    replies,
    agentReplies = [],
  } = thread
  if (isWithdrawn) {
    const objection = agentReplies.findLast(({ kind, hasHeard }) => kind === 'disagree' && hasHeard)
    return { how: 'withdrawn', by: objection?.agent ?? null }
  }
  if (isResolved && !isBotLogin(closedBy, botHandle)) return { how: 'resolved', by: closedBy }
  const reply = replies.at(-1)
  if (reply) return { how: 'replied', by: reply.author }
  return downvotedBy ? { how: 'downvoted', by: downvotedBy } : { how: 'resolved', by: null }
}

/** A stored finding as a thread nobody answered: it never got one, or GitHub did not list them. */
export function threadOfRow(row: Finding): PriorThread {
  return {
    path: row.file,
    line: row.line,
    title: row.title,
    severity: row.severity,
    category: row.category,
    isResolved: false,
    isOutdated: false,
    replies: [],
    fingerprint: row.fingerprint ?? undefined,
    round: row.sinceRound ?? undefined,
    url: row.threadUrl ?? undefined,
  }
}
