import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import { isCheckCurrent, postCompletedCheckRun } from '../check-run'
import { answerThread, changeThread, type PrRef, type ThreadRoot } from '../github'
import { renderDismissedReply, renderRestoredReply } from '../render'
import { isTransient } from '../retry'
import { restateVerdict } from '../review-state'
import { commentIdOf } from '../settle'
import type { PriorThread } from '../types'
import { repeatInStack } from './stack'
import type { WeighedRound } from './types'
import { restatement, weighedCompletion } from './utils'

const logger = createLogger('whiskers-review')
/** Threads the bot closes right now, by their first comment. */
const beingClosed = new Set<string>()

/** GitHub being down means trying it all again; what it refuses for good must not hold the rest. */
async function say<T>(ref: PrRef, what: string, telling: () => Promise<T>): Promise<T | undefined> {
  try {
    return await telling()
  } catch (error) {
    if (isTransient(error)) throw error
    logger.warn({ ...ref, err: error }, `${what} not told`)
    return undefined
  }
}

/** The bot's own review follows a verdict that people changed. */
export async function followVerdict(
  ref: PrRef,
  review: Review,
  { contract, report }: WeighedRound,
): Promise<void> {
  const { verdict } = report.review
  if (verdict === review.verdict) return
  await say(ref, 'verdict', () =>
    restateVerdict(ref, contract.head, verdict, restatement(contract)),
  )
}

/** Puts the round's verdict on GitHub, the check and the bot's own review; says whether it was news. */
export async function tellVerdict(
  ref: PrRef,
  review: Review,
  weighed: WeighedRound,
): Promise<boolean> {
  const { contract } = weighed
  const completion = weighedCompletion(ref, weighed)
  const isPosted = await say(ref, 'check', async () => {
    if (await isCheckCurrent(ref, contract.head, completion)) return false
    await postCompletedCheckRun(ref, review, completion)
    return true
  })
  await followVerdict(ref, review, weighed)
  await say(ref, 'verdict in its stack', () => repeatInStack(ref, weighed))
  return isPosted ?? false
}

/**
 * `close` closes these threads and says there why, for a finding that is dismissed on GitHub or
 * withdrawn. Whatever is counted in between leaves them alone: it finds a decision of the console's
 * that nobody told yet, or a closing without a reason.
 */
export async function whileClosing(
  threads: (Pick<ThreadRoot, 'id'> | null)[],
  close: () => Promise<void>,
): Promise<void> {
  const ids = threads.flatMap((thread) => (thread ? [String(thread.id)] : []))
  for (const id of ids) beingClosed.add(id)
  try {
    await close()
  } finally {
    for (const id of ids) beingClosed.delete(id)
  }
}

/** Without a word where the bot gave none, and only what the round has open. */
async function followOn(
  ref: PrRef,
  id: string,
  { isDismissed, isResolved, isFixed, isUnexplained, consoleClosing }: PriorThread,
  isOpen: boolean,
): Promise<void> {
  if (isResolved) return
  if (isDismissed) {
    if (isUnexplained || consoleClosing) return
    await answerThread(ref, id, renderDismissedReply(), 'resolve')
  } else if (!isFixed && consoleClosing === 'closed') {
    await answerThread(ref, id, renderRestoredReply(), 'unresolve')
  } else if (isUnexplained && isOpen) {
    await changeThread(ref, id, 'unresolve')
  }
}

/**
 * Closes the threads of findings dismissed in the console, and opens again those brought back, but
 * for what was fixed. A thread somebody else has touched since stays as they left it.
 */
export async function followConsole(
  ref: PrRef,
  { threads, contract }: WeighedRound,
): Promise<void> {
  const { blockers, suggestions } = contract
  const open = new Set([...blockers, ...suggestions].map(({ thread }) => commentIdOf(thread)))
  for (const thread of threads) {
    const { id, url } = thread
    const comment = commentIdOf(url)
    if (!id || beingClosed.has(comment ?? '')) continue
    await followOn(ref, id, thread, open.has(comment)).catch((error: unknown) => {
      logger.warn(
        { ...ref, thread: url, err: error },
        'thread not brought in line with the console',
      )
    })
  }
}
