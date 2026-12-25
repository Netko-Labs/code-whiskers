import { createLogger } from '@code-whiskers/logger'
import { GITHUB_AWAY } from '@code-whiskers/studio-domain'

const logger = createLogger('studio-github-sync')

/** Nobody could ask GitHub, and what to do about it. The message follows "Not synced: ". */
export class GithubUnasked extends Error {
  constructor(reason: string) {
    super(`${reason}.`)
    this.name = 'GithubUnasked'
  }
}

/** For a failure that may have passed by the next time: GitHub is away, or our own database was. */
export function couldNotAsk(error: unknown): GithubUnasked {
  logger.warn({ err: error }, 'GitHub could not be asked')
  return new GithubUnasked(GITHUB_AWAY)
}
