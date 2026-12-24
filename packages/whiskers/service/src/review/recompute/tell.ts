import { createLogger } from '@code-whiskers/logger'
import type { Review } from '@code-whiskers/whiskers-domain'
import { postCompletedCheckRun } from '../check-run'
import { answerThread, isCheckCurrent, type PrRef } from '../github'
import { renderDismissedReply, renderRestoredReply } from '../render'
import { isTransient } from '../retry'
import { restateVerdict } from '../review-state'
import type { PriorThread } from '../types'
import type { WeighedRound } from './types'
import { restatement, weighedCompletion } from './utils'

const logger = createLogger('whiskers-review')

/** GitHub being down means trying it all again; what it refuses for good must not hold the rest. */
async function say<T>(ref: PrRef, what: string, telling: () => Promise<T>): Promise<T | undefined> {
  try {
    return await telling()
  } catch (error) {
    if (isTransient(error)) throw error
    logger.warn(
      { ...ref, err: error instanceof Error ? error.message : String(error) },
      `${what} not told`,
    )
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
  return isPosted ?? false
}

/**
 * Closes the threads of findings dismissed in the console, and opens again those brought back. A
 * thread somebody else has touched since stays as they left it.
 */
export async function followConsole(ref: PrRef, threads: PriorThread[]): Promise<void> {
  for (const { id, url, isDismissed, isResolved, consoleClosing } of threads) {
    if (!id) continue
    const isToClose = isDismissed === true && !isResolved && !consoleClosing
    const isToOpen = !isDismissed && consoleClosing === 'closed'
    if (!isToClose && !isToOpen) continue
    const telling = isToClose
      ? answerThread(ref, id, renderDismissedReply(), 'resolve')
      : answerThread(ref, id, renderRestoredReply(), 'unresolve')
    await telling.catch((error: unknown) => {
      logger.warn(
        { ...ref, thread: url, err: error instanceof Error ? error.message : String(error) },
        'thread not brought in line with the console',
      )
    })
  }
}
