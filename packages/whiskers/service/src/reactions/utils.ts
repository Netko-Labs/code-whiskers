import type { WatchedPullRequest } from '../queries'
import { type PrRef, splitHidden } from '../review'
import { isBotLogin } from '../shared/bot'
import { FRESH_FOR_MS, REACTION_COMMANDS, SLOW_SCAN_INTERVAL_MS } from './constants'
import type { Look, PendingReaction, ReactionContent, ScannedComment } from './types'

const MARKER = /<!-- cw:reaction:(-1|rocket|confused) -->/g

/** Hidden in the bot's reply on the thread: that reaction was handled, never act on it twice. */
export function reactionMarker(content: ReactionContent): string {
  return `\n\n<!-- cw:reaction:${content} -->`
}

export const nameOf = ({ owner, repo, prNumber }: PrRef): string => `${owner}/${repo}#${prNumber}`

/**
 * Whether a pass that begins `now` looks at a pull request. Every one does where people are at work:
 * it is open, was reviewed lately and has a finding on it. The others take their turn less often.
 */
export function isDue(
  { isOpen, reviewedAt }: WatchedPullRequest,
  last: Look | undefined,
  now: number,
): boolean {
  if (!last || reviewedAt.getTime() > last.at) return true
  const isFresh = isOpen && now - reviewedAt.getTime() < FRESH_FOR_MS
  return (isFresh && last.hasFindings) || now - last.at >= SLOW_SCAN_INTERVAL_MS
}

/** The key studio stores a dismissal under — `file:title`, exactly as the ignore flow writes it. */
export function dismissalKey(finding: { file: string; title: string }): string {
  return `${finding.file}:${finding.title}`
}

/** The comment a finding was raised in, which opens its thread. */
export function isOwnFinding({ inReplyToId, finding }: ScannedComment): boolean {
  return inReplyToId === null && finding !== null
}

/**
 * Command reactions on the bot's own finding comments that no bot reply in the thread has
 * handled yet. Counts only — who reacted is checked afterwards, and only for these.
 */
export function pendingReactions(
  comments: ScannedComment[],
  botHandle: string,
  dismissed: ReadonlySet<string> = new Set(),
): PendingReaction[] {
  const handled = new Map<number, Set<string>>()
  for (const comment of comments) {
    if (comment.inReplyToId === null || !isBotLogin(comment.author, botHandle)) continue
    const seen = handled.get(comment.inReplyToId) ?? new Set<string>()
    const { hidden } = splitHidden(comment.body)
    for (const match of hidden.matchAll(MARKER)) if (match[1]) seen.add(match[1])
    handled.set(comment.inReplyToId, seen)
  }

  return comments.filter(isOwnFinding).flatMap((root) =>
    (Object.keys(REACTION_COMMANDS) as ReactionContent[])
      .filter((content) => (root.reactions[content] ?? 0) > 0)
      .filter((content) => !handled.get(root.id)?.has(content))
      // A 👎 leaves no reply; the dismissal recorded in studio is its "handled" mark.
      .filter(
        (content) =>
          !(
            content === '-1' &&
            dismissed.has(dismissalKey({ file: root.path, title: root.finding ?? '' }))
          ),
      )
      .map((content) => ({ thread: root, content, command: REACTION_COMMANDS[content] })),
  )
}
