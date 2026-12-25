import { type ChunkPlan, planChunks } from '../chunk'
import { isBase } from '../coverage'
import {
  changeIn,
  fetchDeltaDiff,
  isOneChange,
  knownAfter,
  narrowDelta,
  type Pushed,
  type ReadChange,
} from '../delta'
import { fetchDiffBetween, type PrHead, type PrRef } from '../github'
import { isStillHead } from '../review-state'
import type { PlanInput, ReadingPlan } from './types'
import { unchangedSince, warnWithout } from './utils'

async function deltaSince(
  ref: PrRef,
  from: string,
  headSha: string,
  diff: string,
): Promise<Pushed | null> {
  if (from === headSha) return { from, raw: '', own: '' }
  const raw = await fetchDeltaDiff(ref, from, headSha).catch(warnWithout('delta diff', null))
  if (raw === null) return null
  const own = narrowDelta(raw, diff)
  // The two diffs line up only while they end at the same commit; else nothing may be left out.
  const isAligned = own === raw || (await isStillHead(ref, headSha))
  return { from, raw, own: isAligned ? own : raw }
}

/**
 * Knows the pull request's change again. The diff that is read is the newest GitHub has, which may be
 * of another push: a verdict must not go over to code that nobody read, so it counts only when these
 * very commits have the same one.
 */
async function changeOf(ref: PrRef, head: PrHead, diff: string): Promise<ReadChange | null> {
  const change = changeIn(diff)
  if (!change) return null
  const own = await fetchDiffBetween(ref, head.baseSha, head.sha).then(
    changeIn,
    warnWithout('diff between commits', null),
  )
  return own && isOneChange(own, change) ? change : null
}

/**
 * What there is to read. A push after a review is read for what it changes in the pull request, which
 * is nothing when the same commit is looked at again. A first push, a forced review and one with no
 * base to stand on are read whole, unless nobody asked and all of it was read before: then only the
 * files are read that the base branch changed as well.
 */
export async function planReading(input: PlanInput): Promise<ReadingPlan> {
  const { ref, head, diff, previous, options, chunkChars } = input
  const whole = planChunks(diff, chunkChars)
  const tooLong = whole.unread.map(({ file }) => file)
  const last = previous?.review
  const from = !options.force && last && isBase(last, tooLong)
  const [delta, change] = await Promise.all([
    from ? deltaSince(ref, last.headSha, head.sha, diff) : null,
    changeOf(ref, head, diff),
  ])
  if (!delta || !last) {
    const same = last && !options.isAsked ? unchangedSince(last, diff, change) : null
    const plan = same ? planChunks(same.own, chunkChars) : whole
    return { delta: same, plan, leftUnread: [], change }
  }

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
    change: knownAfter(last, change, delta.raw),
  }
}
