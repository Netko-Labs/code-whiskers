import { createLogger } from '@code-whiskers/logger'
import { changeThread, type PrRef, replyToReviewComment } from '../github'
import { type ReviewTarget, renderLetGo, renderStillOpen } from '../render'
import { commentIdOf } from '../settle'
import type { PriorThread } from '../types'
import type { RuledThread, StillOpen } from './types'
import { isLetGo } from './utils'
import { FOUND_AGAIN } from './values'

const logger = createLogger('whiskers-review')

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * Whether GitHub closed the conversation. It refuses without the App's contents write permission, on
 * top of the pull requests one that posting reviews takes.
 */
async function isClosing(ref: PrRef, thread: PriorThread): Promise<boolean> {
  if (!thread.id) return false
  try {
    await changeThread(ref, thread.id, 'resolve')
    return true
  } catch (error) {
    logger.warn({ ...ref, thread: thread.url, err: messageOf(error) }, 'settled thread left open')
    return false
  }
}

/**
 * What a coding agent that waits hears about a blocker that stays open, or null: none waits, or it
 * would hear a second time that nobody could tell.
 */
function answerTo(
  thread: PriorThread,
  ruling: StillOpen,
  target: ReviewTarget,
  round: number,
): string | null {
  const agent = thread.agentReplies?.findLast(({ isWaiting }) => isWaiting)
  if (!agent || agent.kind === 'question') return null
  const isUnchecked = ruling.outcome === 'unchecked'
  if (isUnchecked && agent.hasHeard) return null
  const { agent: name, kind } = agent
  const reason = 'reason' in ruling ? ruling.reason : FOUND_AGAIN
  const outcome = isUnchecked ? 'failed' : 'stands'
  return renderStillOpen({ agent: name, kind }, target, { outcome, round, reason })
}

/**
 * Says on each blocker's conversation what this round made of it. One that is settled is closed with
 * the reason; one that is still open is answered where a coding agent waits to hear, and else left
 * alone. Never throws: the verdict does not wait for GitHub to take every word.
 */
export async function tellRulings(
  ref: PrRef,
  { headSha, round }: { headSha: string; round: number },
  ruled: RuledThread[],
): Promise<void> {
  const target = { owner: ref.owner, repo: ref.repo, headSha }
  for (const { thread, ruling } of ruled) {
    const commentId = commentIdOf(thread.url)
    // Told already, by a worker that got no further than this.
    if (!commentId || (isLetGo(ruling) && thread.isExplained)) continue
    const said = isLetGo(ruling)
      ? renderLetGo(ruling, target, { round, isClosed: await isClosing(ref, thread) })
      : answerTo(thread, ruling, target, round)
    if (!said) continue
    await replyToReviewComment(ref, Number(commentId), said).catch((error: unknown) => {
      logger.warn({ ...ref, thread: thread.url, err: messageOf(error) }, 'ruling not told')
    })
  }
}
