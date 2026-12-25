import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { WaivedItem } from './brief'
import { GITHUB_ANSWER_MS } from './constants'
import type { PrRef } from './github'
import { inTime } from './in-time'
import { isWaivedBlocker } from './settle'
import { fetchBotThreads } from './threads'

const logger = createLogger('whiskers-review')
/** What a conversation does not say apart from the rest of the comment. */
const UNTOLD = { doneWhen: null, recheck: null, recheckReason: null }

/**
 * The blockers people settled, as their conversations tell them: a round loses its row of one that
 * is answered after it. Null when GitHub does not say in time: whoever reads the brief waits.
 */
export async function waivedOn(
  ref: PrRef,
  waitMs = GITHUB_ANSWER_MS,
): Promise<WaivedItem[] | null> {
  try {
    const { botHandle } = whiskersEnvConfig.github
    const threads = await inTime(fetchBotThreads(ref, botHandle), waitMs)
    return threads
      .filter(isWaivedBlocker)
      .flatMap(({ fingerprint, severity, title, path, line, url = null }) =>
        fingerprint && severity
          ? { fingerprint, severity, title, file: path, line, threadUrl: url, ...UNTOLD }
          : [],
      )
  } catch (error) {
    logger.warn({ ...ref, err: error }, 'merge brief without what was answered on GitHub')
    return null
  }
}
