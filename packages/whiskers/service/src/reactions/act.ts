import { createLogger } from '@code-whiskers/logger'
import { runFix } from '../fix'
import { answerQuestion, type Dismissal, dismissFinding, tellFailure } from '../mentions'
import { type BotRequest, type PrRef, replyToReviewComment } from '../review'
import { EXPLAIN_PROMPT, REACTION_EMOJI } from './constants'
import type { PendingReaction } from './types'
import { reactionMarker } from './utils'

const logger = createLogger('whiskers-reactions')

async function carryOut(
  ref: PrRef,
  { thread, content, command }: PendingReaction,
  author: string,
): Promise<Dismissal | undefined> {
  const marker = reactionMarker(content)
  const request: BotRequest = { author, thread, body: '' }
  if (command === 'ignore') {
    return await dismissFinding(ref, request, `reacted ${REACTION_EMOJI[content]}`, marker)
  }
  if (command === 'explain') {
    await answerQuestion(ref, request, EXPLAIN_PROMPT, marker)
    return undefined
  }
  // The marker goes first: a fix can take minutes, and the next scan must not start another.
  await replyToReviewComment(ref, thread.id, `Fixing — requested by @${author} with 🚀.${marker}`)
  await runFix(ref, { ...request, body: '@code-whiskers fix' })
  return undefined
}

/**
 * Does what a reaction asks for. A 🚀 is marked as handled before its fix starts, so its failure is
 * said at once. The others are tried again by the next scans, and only the last failure is said,
 * which marks them handled too. A 👎 returns the dismissal, which is still to be counted.
 */
export async function act(
  ref: PrRef,
  pending: PendingReaction,
  author: string,
  isLast: boolean,
): Promise<Dismissal | undefined> {
  const { command, content, thread } = pending
  try {
    return await carryOut(ref, pending, author)
  } catch (error) {
    logger.warn(
      { ...ref, command, err: error instanceof Error ? error.message : String(error) },
      'reaction command failed',
    )
    if (command !== 'fix' && !isLast) return undefined
    const asked = command === 'explain' ? 'question' : command
    await tellFailure(ref, { author, thread }, asked, error, reactionMarker(content))
    return undefined
  }
}
