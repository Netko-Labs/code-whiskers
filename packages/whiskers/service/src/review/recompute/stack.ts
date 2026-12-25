import { createLogger } from '@code-whiskers/logger'
import { endStackLook, takeStackLook } from '../../mutations'
import { isWhole } from '../coverage'
import { type PrRef, postPrVerdict } from '../github'
import { isTransient } from '../retry'
import { ownVerdict } from '../review-state'
import type { WeighedRound } from './types'
import { repetition } from './utils'

const logger = createLogger('whiskers-review')

/**
 * Says a verdict from before the pull request joined its stack again: GitHub counts it from then on,
 * and holds the merge until then. Only one worker looks, so each time it joins that happens once.
 */
export async function repeatInStack(ref: PrRef, { contract, report }: WeighedRound): Promise<void> {
  const { verdict } = report.review
  // Of a change that was not read whole there is no verdict to vouch for.
  if (verdict === 'comment' || !isWhole(report.coverage)) return
  const until = await takeStackLook(ref)
  if (!until) return
  let dueAt: Date | null = null
  try {
    const last = await ownVerdict(ref)
    // None, when somebody dismissed it: that is not taken back here.
    if (last?.verdict !== verdict || last.isCounted) return
    if (await postPrVerdict(ref, contract.head, verdict, repetition(verdict))) {
      logger.info({ ...ref, headSha: contract.head, verdict }, 'verdict repeated in its stack')
    }
    dueAt = until
  } catch (error) {
    if (isTransient(error)) dueAt = new Date()
    throw error
  } finally {
    await endStackLook(ref, until, dueAt)
  }
}
