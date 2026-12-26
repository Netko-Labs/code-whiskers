import { createLogger } from '@code-whiskers/logger'
import { GITHUB_AWAY, GITHUB_SPENT } from '@code-whiskers/studio-domain'
import { RequestError } from 'octokit'

const logger = createLogger('studio-github-sync')
const MINUTE_MS = 60_000

/** Nobody could ask GitHub, and what to do about it. The message follows "Not synced: ". */
export class GithubUnasked extends Error {
  constructor(reason: string) {
    super(`${reason}.`)
    this.name = 'GithubUnasked'
  }
}

/** How long GitHub refuses them for what they asked it already. 0 when that was not the reason. */
function minutesSpent(error: unknown): number {
  const headers = error instanceof RequestError ? error.response?.headers : undefined
  if (headers?.['x-ratelimit-remaining'] !== '0') return 0
  const resetsAt = Number(headers['x-ratelimit-reset']) * 1_000
  return Math.max(0, Math.ceil((resetsAt - Date.now()) / MINUTE_MS)) || 0
}

/** For a failure that may have passed by the next time: GitHub is away, or our own database was. */
export function couldNotAsk(error: unknown): GithubUnasked {
  logger.warn({ err: error }, 'GitHub could not be asked')
  const minutes = minutesSpent(error)
  if (minutes === 0) return new GithubUnasked(GITHUB_AWAY)
  const wait = minutes === 1 ? 'a minute' : `${minutes} minutes`
  return new GithubUnasked(`${GITHUB_SPENT}, try again in ${wait}`)
}
