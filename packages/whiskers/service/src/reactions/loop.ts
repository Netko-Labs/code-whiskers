import { createLogger } from '@code-whiskers/logger'
import { reportError } from '@code-whiskers/observability/server'
import { isRepositoryApproved } from '../installations'
import { getWatchedPullRequests, type WatchedPullRequest } from '../queries'
import { isShuttingDown, isTransient, pausedUntil } from '../review'
import { CLOSED_WINDOW_MS, SCAN_INTERVAL_MS, WATCHED_FOR_MS } from './constants'
import { scanPullRequest } from './scan'
import { threadWatch } from './threads'
import type { Look, LookedAt, ThreadWatch } from './types'
import { isDue, nameOf } from './utils'

const logger = createLogger('whiskers-reactions')
let looks = new Map<string, Look>()
/** An account whose last pass is not over: Octokit may be sleeping out its rate limit. */
const underWay = new Set<string>()
const saidPaused = new Map<string, number>()

const accountOf = ({ owner }: WatchedPullRequest) => owner.toLowerCase()

function failed(about: object, error: unknown, what: string): void {
  logger.warn({ ...about, err: error instanceof Error ? error.message : String(error) }, what)
  reportError(error, { tags: { task: 'reactions' } })
}

function isPaused(account: string): boolean {
  const until = pausedUntil(account)
  if (!until) return false
  if (saidPaused.get(account) !== until.getTime()) {
    logger.warn({ account, until }, 'GitHub’s hourly quota is nearly spent: reactions wait')
    saidPaused.set(account, until.getTime())
  }
  return true
}

/** One pass over pull requests of one account, one after the other. */
export async function scanAccount(
  account: string,
  pulls: WatchedPullRequest[],
  { now = Date.now(), watch = threadWatch }: { now?: number; watch?: ThreadWatch } = {},
): Promise<void> {
  const open: LookedAt[] = []
  const mayAsk = () => !isShuttingDown() && !isPaused(account)
  for (const { isOpen, reviewedAt: _, ...ref } of pulls) {
    if (!mayAsk()) return
    const name = nameOf(ref)
    try {
      // An approval is for the whole account. Nothing is noted, so the next pass asks again.
      if (!(await isRepositoryApproved(ref.owner, ref.repo))) return
      const hasFindings = await scanPullRequest(ref)
      looks.set(name, { at: now, hasFindings })
      if (isOpen) open.push({ ref, hasFindings })
    } catch (error) {
      // After a mere stumble there may be some. What GitHub does not serve, as after the App was
      // removed, is not asked for every minute.
      looks.set(name, { at: now, hasFindings: isTransient(error) })
      failed(ref, error, 'reaction scan failed')
    }
  }
  if (mayAsk()) await watch.look(open, mayAsk)
}

/** Looks at every pull request whose turn it is. An account that takes long holds up no other. */
export async function scanDue(now = Date.now()): Promise<void> {
  const watched = await getWatchedPullRequests(
    new Date(now - WATCHED_FOR_MS),
    new Date(now - CLOSED_WINDOW_MS),
  )
  const names = new Set(watched.map(nameOf))
  looks = new Map([...looks].filter(([name]) => names.has(name)))
  const due = Map.groupBy(
    watched.filter((pull) => isDue(pull, looks.get(nameOf(pull)), now)),
    accountOf,
  )
  await Promise.all(
    [...due].map(async ([account, pulls]) => {
      if (underWay.has(account)) return
      underWay.add(account)
      try {
        await scanAccount(account, pulls, { now })
      } catch (error) {
        failed({ account }, error, 'conversations not looked at')
      } finally {
        underWay.delete(account)
      }
    }),
  )
}

async function pass(): Promise<void> {
  // The timers discard this promise; a database blip must be logged, never crash the worker.
  await scanDue().catch((error: unknown) => {
    failed({}, error, 'reaction scan could not list pull requests')
  })
}

/**
 * Reactions on the reviewer's comments are commands; GitHub never pushes them, so poll. Not at once:
 * the worker this one replaces may still be answering one, and only its answer says so.
 */
export function startReactionLoop(): void {
  setInterval(() => void pass(), SCAN_INTERVAL_MS)
}
