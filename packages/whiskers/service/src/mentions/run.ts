import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { type FixTarget, runFix } from '../fix'
import { acknowledge, type PrRef, replyWhereAsked, requestReview } from '../review'
import { type ParsedMention, parseMention } from '../shared/bot'
import { busyWith } from '../shared/busy'
import { answerQuestion } from './answer'
import { SLOW_COMMANDS } from './constants'
import { tellFailure } from './failure'
import { ignoreFinding } from './ignore'
import { rememberNote } from './remember'
import type { MentionSource } from './types'

const logger = createLogger('whiskers-mentions')

async function carryOut(ref: PrRef, target: FixTarget, { command, text }: ParsedMention) {
  if (command === 'fix') return await runFix(ref, target)
  if (command === 'ignore') return await ignoreFinding(ref, target, text)
  if (command === 'remember') return await rememberNote(ref, target, text)
  if (command === 'question') return await answerQuestion(ref, target, text)
  const { state, message } = await requestReview(ref)
  // A review that is coming speaks for itself; one that is not has to be explained.
  if (state === 'started' || state === 'running') return
  await replyWhereAsked(ref, target, message)
}

async function respond(ref: PrRef, target: FixTarget, source: MentionSource): Promise<void> {
  const mention = parseMention(target.body, whiskersEnvConfig.github.botHandle)
  const { command } = mention
  logger.info({ ...ref, command, author: target.author }, 'mention received')

  // The reaction says the mention was heard by what takes a while to answer it.
  if (source.commentId !== null && SLOW_COMMANDS.has(command)) {
    await acknowledge(ref, source.commentId, source.isReviewComment).catch(() => undefined)
  }
  try {
    await carryOut(ref, target, mention)
  } catch (error) {
    await tellFailure(ref, target, command, error)
    throw error
  }
}

/**
 * Routes one `@code-whiskers …` from a repo insider to the command it names. One that fails is
 * answered on the pull request, and still throws for whoever keeps track of errors.
 */
export const runMention = (ref: PrRef, target: FixTarget, source: MentionSource): Promise<void> =>
  busyWith(respond(ref, target, source))
