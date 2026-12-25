import { createLogger } from '@code-whiskers/logger'
import { type LlmRuling, LlmRulingSchema } from '@code-whiskers/whiskers-domain'
import { generateObject } from 'ai'
import { addUsage, createTokenTally, repairText, type TokenTally } from '../../shared/llm'
import { RULING_SYSTEM } from '../prompt'
import { mentionModel, reviewProvider } from '../providers'
import type { ReviewCommit } from '../types'
import { RULING_TIMEOUT_MS } from './constants'

const logger = createLogger('whiskers-review')

async function askMentionModel(question: string, tokens: TokenTally): Promise<LlmRuling> {
  const { object, usage } = await generateObject({
    model: await mentionModel(),
    schema: LlmRulingSchema,
    system: RULING_SYSTEM,
    prompt: question,
    abortSignal: AbortSignal.timeout(RULING_TIMEOUT_MS),
    repairText,
  })
  addUsage(tokens, usage)
  return object
}

/** The reviewer's checker rules in a checkout; without one, the model that answers mentions does. */
export async function askForRuling(commit: ReviewCommit, question: string): Promise<LlmRuling> {
  const provider = await reviewProvider()
  const tokens = createTokenTally()
  const ruling = await (provider.rule?.(commit, question, tokens) ??
    askMentionModel(question, tokens))
  logger.info({ ...commit, ruling: ruling.ruling, ...tokens }, 'disputed finding ruled on')
  return ruling
}
