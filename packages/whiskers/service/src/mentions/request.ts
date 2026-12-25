import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { askInsider, type BotRequest, type PrRef, threadOfComment } from '../review'
import { GITHUB_ANSWER_MS } from '../review/constants'
import { inTime } from '../review/in-time'
import { isBotLogin } from '../shared/bot'
import type { Mention } from './types'

const logger = createLogger('whiskers-mentions')

async function read(ref: PrRef, { by, body, comment }: Mention): Promise<BotRequest | null> {
  const { login: author, association } = by
  if (!(await askInsider(ref, by))) {
    // The reviewer's own comments name it too, to say how to reach it.
    if (!isBotLogin(author, whiskersEnvConfig.github.botHandle)) {
      logger.info({ ...ref, author, association }, 'mention refused: not an insider')
    }
    return null
  }
  const thread = comment && (await threadOfComment(ref, comment))
  return { author, body, thread, saidAt: comment?.created_at }
}

/**
 * What a mention asks for, with the thread it was typed on, looked up once for every command. Null
 * for anybody but an insider: answers and fixes spend money. Throws while GitHub does not say who
 * wrote it or what the thread is about, so that the event is delivered again.
 */
export const readMention = (ref: PrRef, mention: Mention): Promise<BotRequest | null> =>
  inTime(read(ref, mention), GITHUB_ANSWER_MS)
