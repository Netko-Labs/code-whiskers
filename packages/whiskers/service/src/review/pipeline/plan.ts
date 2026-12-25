import type { PreviousReview } from '../../queries'
import { type ChunkPlan, planChunks } from '../chunk'
import { isBase } from '../coverage'
import { type Delta, fetchDeltaDiff, narrowDelta } from '../delta'
import type { PrRef } from '../github'
import { isStillHead } from '../review-state'
import type { ReadingPlan, RunReviewOptions } from './types'
import { warnWithout } from './utils'

async function deltaSince(
  ref: PrRef,
  from: string,
  headSha: string,
  diff: string,
): Promise<Delta | null> {
  if (from === headSha) return { from, raw: '', own: '' }
  const raw = await fetchDeltaDiff(ref, from, headSha).catch(warnWithout('delta diff', null))
  if (raw === null) return null
  const own = narrowDelta(raw, diff)
  // The two diffs line up only while they end at the same commit; else nothing may be left out.
  const isAligned = own === raw || (await isStillHead(ref, headSha))
  return { from, raw, own: isAligned ? own : raw }
}

/**
 * What there is to read. A push after a review is read for what it changes in the pull request, which
 * is nothing when the same commit is looked at again; a first push, a forced review and one with no
 * base to stand on are read whole.
 */
export async function planReading(input: {
  ref: PrRef
  headSha: string
  diff: string
  previous: PreviousReview | undefined
  options: RunReviewOptions
  chunkChars: number | undefined
}): Promise<ReadingPlan> {
  const { ref, headSha, diff, previous, options, chunkChars } = input
  const whole = planChunks(diff, chunkChars)
  const tooLong = whole.unread.map(({ file }) => file)
  const last = previous?.review
  const from = !options.force && last && isBase(last, tooLong)
  const delta = from ? await deltaSince(ref, last.headSha, headSha, diff) : null
  if (!delta || !last) return { delta: null, plan: whole, leftUnread: [] }

  const plan = planChunks(options.isDocsOnly ? '' : delta.own, chunkChars)
  // What the last review left unread for being too long stays unread while only a delta is read.
  const leftUnread = whole.unread.filter(
    ({ file }) =>
      last.unreadFiles.includes(file) && !plan.unread.some((part) => part.file === file),
  )
  return {
    delta,
    plan: { ...plan, unread: [...plan.unread, ...leftUnread] } satisfies ChunkPlan,
    leftUnread: leftUnread.map(({ file }) => file),
  }
}
