import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { isFixRunning } from '../fix'
import { countDismissals, type Dismissal, tellCutShort } from '../mentions'
import {
  askInsider,
  commentIdOf,
  fetchBotThreads,
  isShuttingDown,
  type PrRef,
  readSuppressions,
  suppressedFindings,
  whileDismissing,
} from '../review'
import { isBotLogin } from '../shared/bot'
import { busyWith } from '../shared/busy'
import { act } from './act'
import { listReactions, listReviewComments } from './comments'
import { MAX_ATTEMPTS, RECONSIDERED_AFTER_MS } from './constants'
import type { GivenReaction, PendingReaction, ScannedComment } from './types'
import { dismissalKey, isOwnFinding, pendingReactions } from './utils'

const logger = createLogger('whiskers-reactions')
// By who reacted, so that another reaction starts afresh. A handler that keeps failing leaves no
// marker, and nor does a word that does not count: neither is worth a request a minute for ever.
const attempts = new Map<string, number>()
const refusedAt = new Map<string, number>()

async function pendingOn(ref: PrRef, comments: ScannedComment[]): Promise<PendingReaction[]> {
  const { botHandle } = whiskersEnvConfig.github
  const pending = pendingReactions(comments, botHandle)
  if (!pending.some(({ command }) => command === 'ignore')) return pending
  const decided = await readSuppressions(`${ref.owner}/${ref.repo}`)
  // Without studio there is no telling a handled 👎 from a new one; fix and explain still run.
  if (!decided) return pending.filter(({ command }) => command !== 'ignore')
  const dismissed = new Set(suppressedFindings(decided.suppressions).map(dismissalKey))
  return pendingReactions(comments, botHandle, dismissed)
}

/**
 * Whose 👎 dismisses the finding: nobody's when it was brought back in the console since. The
 * thread is still closed then for the old 👎, or says that it was opened again after it.
 */
async function downvoterOf(ref: PrRef, { thread }: PendingReaction): Promise<string | undefined> {
  const threads = await fetchBotThreads(ref, whiskersEnvConfig.github.botHandle, askInsider)
  const found = threads.find(({ url }) => commentIdOf(url) === String(thread.id))
  return found?.consoleClosing === 'closed' ? undefined : found?.downvotedBy
}

/** Whose word a reaction is; nobody's without an insider. Throws while GitHub does not say. */
async function giverOf(ref: PrRef, pending: PendingReaction, given: GivenReaction[]) {
  for (const { login, isBot } of given) {
    if (isBotLogin(login, whiskersEnvConfig.github.botHandle)) continue
    if (!(await askInsider(ref, { login, isBot }))) continue
    return pending.command === 'ignore' ? await downvoterOf(ref, pending) : login
  }
  return undefined
}

async function handle(ref: PrRef, pending: PendingReaction): Promise<Dismissal | undefined> {
  const { thread, content, command } = pending
  const given = await listReactions(ref, thread.id, content)
  const key = `${thread.id}:${content}:${given.map(({ id }) => id).join()}`
  const tried = attempts.get(key) ?? 0
  if (tried >= MAX_ATTEMPTS) return undefined
  if (Date.now() - (refusedAt.get(key) ?? 0) < RECONSIDERED_AFTER_MS) return undefined
  // A fix somebody typed is under way; this one waits for the next scan rather than be refused.
  if (command === 'fix' && isFixRunning(ref)) return undefined
  const login = await giverOf(ref, pending, given)
  if (!login) {
    // Only the second no counts: GitHub may list a 👎 a moment before it says when it was given.
    refusedAt.set(key, refusedAt.has(key) ? Date.now() : 0)
    return undefined
  }
  // The next worker scans too, and has the time to finish what it begins.
  if (isShuttingDown()) return undefined
  logger.info({ ...ref, command, login }, 'reaction command')
  attempts.set(key, tried + 1)
  return await busyWith(
    act(ref, pending, login, tried + 1 >= MAX_ATTEMPTS),
    // Only a 🚀 is marked as handled before it is; the next worker takes up the others.
    command === 'fix' ? () => tellCutShort(ref, { author: login, thread }, 'fix') : undefined,
  )
}

async function dismissAll(ref: PrRef, downvotes: PendingReaction[]): Promise<void> {
  const dismissals: Dismissal[] = []
  try {
    for (const pending of downvotes) {
      const dismissal = await handle(ref, pending)
      if (dismissal) dismissals.push(dismissal)
    }
  } finally {
    // Those recorded are no longer pending: when GitHub falls silent now, no later scan counts them.
    await countDismissals(ref, dismissals, true)
  }
}

/**
 * Acts on every unhandled command reaction on one pull request, a 👎 before what takes minutes.
 * Says whether there is a finding of ours to react to.
 */
export async function scanPullRequest(ref: PrRef): Promise<boolean> {
  const comments = await listReviewComments(ref)
  const { downvotes = [], others = [] } = Object.groupBy(
    await pendingOn(ref, comments),
    ({ command }) => (command === 'ignore' ? 'downvotes' : 'others'),
  )
  const threads = downvotes.map(({ thread }) => thread)
  await busyWith(whileDismissing(threads, () => dismissAll(ref, downvotes)))
  for (const pending of others) await handle(ref, pending)
  return comments.some(isOwnFinding)
}
