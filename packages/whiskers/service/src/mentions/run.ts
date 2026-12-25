import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { runFix } from '../fix'
import { acknowledge, type BotRequest, type PrRef, replyWhereAsked, requestReview } from '../review'
import { type ParsedMention, parseMention } from '../shared/bot'
import { busyWith } from '../shared/busy'
import { answerQuestion } from './answer'
import { SLOW_COMMANDS } from './constants'
import { tellCutShort, tellFailure } from './failure'
import { commandList } from './hints'
import { ignoreFinding } from './ignore'
import { rememberNote } from './remember'
import type { MentionSource } from './types'

const logger = createLogger('whiskers-mentions')

async function carryOut(ref: PrRef, request: BotRequest, { command, text }: ParsedMention) {
  if (command === 'fix') return await runFix(ref, request)
  if (command === 'ignore') return await ignoreFinding(ref, request, text)
  if (command === 'remember') return await rememberNote(ref, request, text)
  if (command === 'question') return await answerQuestion(ref, request, text)
  if (command === 'help') return await replyWhereAsked(ref, request, commandList())
  const { state, message } = await requestReview(ref)
  // A review that is coming speaks for itself; one that is not has to be explained.
  if (state === 'started' || state === 'running') return
  await replyWhereAsked(ref, request, message)
}

async function respond(
  ref: PrRef,
  request: BotRequest,
  source: MentionSource,
  mention: ParsedMention,
): Promise<void> {
  const { command } = mention
  logger.info({ ...ref, command, author: request.author }, 'mention received')

  // The reaction says the mention was heard by what takes a while to answer it.
  if (source.commentId !== null && SLOW_COMMANDS.has(command)) {
    await acknowledge(ref, source.commentId, source.isReviewComment).catch(() => undefined)
  }
  try {
    await carryOut(ref, request, mention)
  } catch (error) {
    await tellFailure(ref, request, command, error)
    throw error
  }
}

/**
 * Routes one `@code-whiskers …` from a repo insider to the command it names. One that fails is
 * answered on the pull request, and still throws for whoever keeps track of errors.
 */
export async function runMention(
  ref: PrRef,
  request: BotRequest,
  source: MentionSource,
): Promise<void> {
  const mention = parseMention(request.body, whiskersEnvConfig.github.botHandle)
  await busyWith(respond(ref, request, source, mention), () =>
    tellCutShort(ref, request, mention.command),
  )
}
