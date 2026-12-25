import { type ChunkPlan, filesIn, isLeftOut, planChunks } from '../chunk'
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
import { isMovedIn, isOpenedNow } from './opened'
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
 * files are read that the base branch changed as well. Neither holds where a file is read now that
 * the last review did not open: nobody knows what that one had changed.
 */
export async function planReading(input: PlanInput): Promise<ReadingPlan> {
  const { ref, head, diff, previous, options, chunkChars } = input
  const { unreviewedPaths } = options
  const files = filesIn(diff)
  const leftOut = files.filter((file) => isLeftOut(file, unreviewedPaths))
  const whole = planChunks(diff, unreviewedPaths, chunkChars)
  const missed = [...whole.unread.map(({ file }) => file), ...leftOut]
  const last = previous?.review
  const known = last && !isOpenedNow(last.remarks, files, unreviewedPaths) ? last : undefined
  const from = !options.force && known && isBase(known, missed)
  const [delta, change] = await Promise.all([
    from ? deltaSince(ref, known.headSha, head.sha, diff) : null,
    changeOf(ref, head, diff),
  ])
  if (!delta || !last || isMovedIn(delta.raw, files, unreviewedPaths)) {
    const same = known && !delta && !options.isAsked ? unchangedSince(known, diff, change) : null
    const plan = same ? planChunks(same.own, unreviewedPaths, chunkChars) : whole
    return { delta: same, plan, leftUnread: [], leftOut, change }
  }

  const plan = planChunks(options.isDocsOnly ? '' : delta.own, unreviewedPaths, chunkChars)
  // What the last review left unread for being too long stays unread while only a delta is read.
  const leftUnread = whole.unread.filter(
    ({ file }) =>
      last.unreadFiles.includes(file) && !plan.unread.some((part) => part.file === file),
  )
  return {
    delta,
    plan: { ...plan, unread: [...plan.unread, ...leftUnread] } satisfies ChunkPlan,
    leftUnread: leftUnread.map(({ file }) => file),
    leftOut,
    change: knownAfter(last, change, delta.raw),
  }
}
