import type { Finding } from '@code-whiskers/whiskers-domain'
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
