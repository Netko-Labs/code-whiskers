import {
  githubAppProblem,
  githubProblemsOf,
  whiskersEnvConfig,
} from '@code-whiskers/whiskers-config'
import type { GithubProblems } from '@code-whiskers/whiskers-domain'
import { FOREIGN_KEY, FOREIGN_SECRET } from './constants'
import type { AnsweredDelivery } from './types'
import { isAppRefusal } from './utils'

const startedAt = Date.now()
/** What only GitHub can say: that a value is there, readable, and not the right one. */
const heard: GithubProblems = { app: null, webhooks: null }

/** Any other failure is an outage, which says nothing about the App. */
export function noteAppCall(error: unknown = null): void {
  if (error === null) heard.app = null
  else if (isAppRefusal(error)) heard.app = FOREIGN_KEY
}

/**
 * Newest first, as GitHub lists them. A 401 is this worker turning down a signature; one from
 * before it started may have been turned down for a secret that has been corrected since.
 */
export function noteDeliveries(deliveries: readonly AnsweredDelivery[], since = startedAt): void {
  const newest = deliveries.find(({ deliveredAt }) => deliveredAt >= since)
  if (newest) heard.webhooks = newest.statusCode === 401 ? FOREIGN_SECRET : null
}

/** Why GitHub cannot be asked as the App, which a personal token does not make up for. */
export const appProblem = (): string | null =>
  githubAppProblem(whiskersEnvConfig.github) ?? heard.app

export function githubProblems(): GithubProblems {
  const { app, github } = whiskersEnvConfig
  const unset = githubProblemsOf(github, app.dev)
  return { app: unset.app ?? heard.app, webhooks: unset.webhooks ?? heard.webhooks }
}
