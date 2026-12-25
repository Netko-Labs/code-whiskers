import { createLogger } from '@code-whiskers/logger'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import { fetchWhiskers } from './ask'
import { NEWS_RETRY_MS } from './constants'

const logger = createLogger('studio-whiskers')

/** Accounts with news that whiskers was away for. */
const untold = new Set<number>()
let nextTry: ReturnType<typeof setTimeout> | undefined

/** False while whiskers is away. A refusal stands: it looks at every name once an hour by itself. */
async function tell(accounts: number[]): Promise<boolean> {
  try {
    const { ok, status } = await fetchWhiskers('/internal/repositories/renamed', {
      body: { accounts },
    })
    if (!ok) logger.warn({ status }, 'whiskers did not take what is new on GitHub')
    return ok || status < 500
  } catch (error) {
    logger.warn({ err: error }, 'whiskers did not hear what is new on GitHub')
    return false
  }
}

/**
 * A sync found something new in these accounts, which may be another name for a repository. Until
 * whiskers has it too, what people decided goes by one name and the reviews by the other, so one
 * that is away hears of it as soon as it is back. Nobody waits for that.
 */
export async function announceNews(accounts: number[]): Promise<void> {
  const news = [...new Set([...untold, ...accounts])]
  untold.clear()
  if (!studioEnvConfig.whiskers.internalToken || news.length === 0 || (await tell(news))) return
  for (const account of news) untold.add(account)
  clearTimeout(nextTry)
  nextTry = setTimeout(() => void announceNews([]), NEWS_RETRY_MS).unref()
}
