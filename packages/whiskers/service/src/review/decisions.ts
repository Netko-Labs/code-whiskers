import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { getLoopHistory } from '../queries'
import { dropStudioCache } from '../shared/studio'
import { LISTED_WITHIN_MS } from './constants'
import { type AskInsider, keyOfPull, type PrRef } from './github'
import { rowsOf } from './loop'
import { commentIdOf, isRowOf, threadOfRow } from './settle'
import { readSuppressions } from './suppressions'
import { closerOf, listThreads, type SeenThread } from './threads'
import type { Decisions, PriorThread } from './types'

const logger = createLogger('whiskers-review')
/** Who had resolved each conversation when decisions were last counted, by pull request. */
const countedAs = new Map<string, ReadonlyMap<string | undefined, string | undefined>>()

/**
 * A thread the bot closed on the console's word is open again once the console takes that back, and
 * no earlier answer settles it. A dismissal missing from a list that is cut says nothing.
 */
function asConsoleSays(thread: PriorThread, isWhole: boolean): PriorThread {
  if (thread.isUnexplained && !isWhole) return { ...thread, isResolved: true }
  if (thread.consoleClosing !== 'closed') return thread
  if (!isWhole) return { ...thread, consoleClosing: undefined }
  return {
    ...thread,
    isResolved: false,
    isExplained: false,
    downvotedBy: undefined,
    replies: [],
    remarks: [...(thread.remarks ?? []), ...thread.replies],
    isReopened: true,
    isBroughtBack: true,
  }
}

/**
 * The bot's conversations. A finding of the last round without one passes for a comment somebody
 * deleted. So one GitHub shows under another name than ours stands as a thread nobody answered, its
 * line for the code to tell, and one it may not list yet makes this throw.
 */
async function threadsOf(ref: PrRef, ask?: AskInsider): Promise<PriorThread[]> {
  const { botHandle } = whiskersEnvConfig.github
  const { own, foreign } = await listThreads(ref, botHandle, ask)
  const history = await getLoopHistory(ref.owner, ref.repo, ref.prNumber)
  const last = history.reviews.at(-1)
  const comments = new Set(foreign.map(commentIdOf))
  const { misnamed = [], missing = [] } = Object.groupBy(
    rowsOf(history, last?.id).filter(
      (row) => row.threadUrl && !own.some((thread) => isRowOf(row, thread)),
    ),
    ({ threadUrl }) => (comments.has(commentIdOf(threadUrl)) ? 'misnamed' : 'missing'),
  )
  // Not the age of the rows: they are written before GitHub takes the comments, which can take long.
  const postedAgoMs = Date.now() - (last?.completedAt?.getTime() ?? 0)
  if (missing.length > 0 && postedAgoMs < LISTED_WITHIN_MS) {
    throw new Error('GitHub does not list the comments of the last review yet')
  }
  if (misnamed.length > 0) {
    logger.warn(
      { ...ref, botHandle, findings: misnamed.length },
      "the bot's comments go under a name that is neither GITHUB_BOT_HANDLE nor the App's own, so answers there do not count",
    )
  }
  return [...own, ...misnamed.map((row) => ({ ...threadOfRow(row), isOutdated: true }))]
}

/**
 * What people decided so far, on GitHub and in the console, asked afresh. `ask` says whose word
 * counts; when it throws, nothing is known of the threads.
 */
export async function readDecisions(ref: PrRef, ask?: AskInsider): Promise<Decisions> {
  dropStudioCache('suppressions')
  const [threads, listed] = await Promise.all([
    threadsOf(ref, ask).catch((error: unknown) => {
      logger.warn({ ...ref, err: error }, 'review threads unavailable')
      return null
    }),
    readSuppressions(`${ref.owner}/${ref.repo}`),
  ])
  const isWhole = listed?.isWhole ?? false
  if (threads) countedAs.set(keyOfPull(ref), new Map(threads.map((one) => [one.id, one.closedBy])))
  return {
    threads: threads?.map((thread) => asConsoleSays(thread, isWhole)) ?? null,
    suppressions: listed?.suppressions ?? null,
  }
}

/**
 * Whether one of these conversations is otherwise than when decisions were last counted. Whoever
 * looks now and then misses what changed and changed back in between, while a merge or the console
 * had it counted. Says so once: counting it anew may be impossible, as after a newer push.
 */
export function isCountOutdated(ref: PrRef, threads: SeenThread[]): boolean {
  const counted = countedAs.get(keyOfPull(ref))
  const isOutdated = threads.some(
    (seen) => counted?.has(seen.id) && counted.get(seen.id) !== closerOf(seen),
  )
  if (isOutdated) countedAs.delete(keyOfPull(ref))
  return isOutdated
}
