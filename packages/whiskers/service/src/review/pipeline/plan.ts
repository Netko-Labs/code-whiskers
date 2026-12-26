import type { Review } from '@code-whiskers/whiskers-domain'
import { filesIn, isLeftOut, oldPathOf, pathOf, planChunks, sectionsOf } from '../chunk'
import { isBase } from '../coverage'
import {
  type Delta,
  fetchDeltaDiff,
  knownAfter,
  mergedFiles,
  narrowDelta,
  storedChange,
} from '../delta'
import { isDocsOnly } from '../docs-only'
import type { PrRef } from '../github'
import { isStillHead } from '../review-state'
import { isMovedIn, isOpenedNow } from './opened'
import type { PlanInput, ReadingPlan, RunReviewOptions } from './types'
import { shownFiles, unchangedSince, warnWithout } from './utils'

async function deltaSince(
  ref: PrRef,
  last: Review,
  headSha: string,
  diff: string,
): Promise<Delta | null> {
  const from = last.headSha
  if (from === headSha) return { from, raw: '', own: '' }
  const raw = await fetchDeltaDiff(ref, from, headSha).catch(warnWithout('delta diff', null))
  if (raw === null) return null
  // Of a pull request that changes nothing any more there is nothing left to judge.
  const own = narrowDelta(raw, diff, diff ? storedChange(last) : null)
  // The two diffs line up only while they end at the same commit; else nothing may be left out.
  const isAligned = own === raw || (await isStillHead(ref, headSha))
  return { from, raw, own: isAligned ? own : raw }
}

/** Of a push that a merge brought more along with, nobody has told yet that its own part is docs. */
function isDocsPush(
  { own, raw }: Delta,
  { isDocsOnly: isKnown, docsPaths = [] }: RunReviewOptions,
) {
  const files = sectionsOf(own).flatMap((section) => [pathOf(section), oldPathOf(section)])
  return isKnown || (own !== raw && isDocsOnly(files, docsPaths))
}

/**
 * What there is to read. A push after a review is read for what the author changes in the pull
 * request, which is nothing when the same commit is looked at again. A first push, a forced review
 * and one with no base to stand on are read whole, unless nobody asked and all of it was read before.
 * Whether it was merged or rebased, a file that the base branch changed as well is read again: once,
 * as the pull request changes it now. All is read where a file is read now that the last review did
 * not open: nobody knows what that one had changed.
 */
export async function planReading(input: PlanInput): Promise<ReadingPlan> {
  const { ref, head, diff, change, previous, options, chunkChars } = input
  const { unreviewedPaths } = options
  const files = filesIn(diff)
  const leftOut = files.filter((file) => isLeftOut(file, unreviewedPaths))
  const whole = planChunks(diff, unreviewedPaths, chunkChars)
  const missed = [...whole.unread.map(({ file }) => file), ...leftOut]
  const before = previous?.review
  const isStillBase =
    before && isBase(before, missed) && !isOpenedNow(before.remarks, files, unreviewedPaths)
  const last = isStillBase ? before : null
  const push = last && !options.force ? await deltaSince(ref, last, head.sha, diff) : null
  const isOpened = push !== null && isMovedIn(push.raw ?? '', files, unreviewedPaths)
  const known = last && !options.isAsked && !isOpened ? unchangedSince(last, change) : null
  // With lines of the author's in any other file it is another change after all.
  const isSame = sectionsOf(push?.own ?? '').every((one) => known?.again.includes(pathOf(one)))
  const same = isSame ? known : null
  const delta = same ? { ...same, raw: push?.raw ?? null } : push
  if (!last || !delta || isOpened) {
    return { delta: null, again: [], plan: whole, leftUnread: [], leftOut, change }
  }

  const { again, begun } = same ? { ...same, begun: [] } : mergedFiles(last, change, delta)
  const isDocs = isDocsPush(delta, options)
  const own = isDocs ? [] : sectionsOf(delta.own)
  const merged = isDocs ? again : [...again, ...begun]
  const isMerged = (section: string) => merged.includes(pathOf(section))
  const plan = planChunks(
    [...own.filter((one) => !isMerged(one)), ...sectionsOf(diff).filter(isMerged)].join(''),
    unreviewedPaths,
    chunkChars,
  )
  // What the last review left unread for being too long stays unread while only a delta is read.
  const leftUnread = whole.unread.filter(
    ({ file }) =>
      last.unreadFiles.includes(file) && !plan.unread.some((part) => part.file === file),
  )
  return {
    delta,
    again: shownFiles(plan).filter((file) => again.includes(file)),
    plan: { ...plan, unread: [...plan.unread, ...leftUnread] },
    leftUnread: leftUnread.map(({ file }) => file),
    leftOut,
    change: knownAfter(last, change),
  }
}
