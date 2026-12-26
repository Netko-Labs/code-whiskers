import type { Review } from '@code-whiskers/whiskers-domain'
import {
  filesIn,
  isLeftOut,
  isReviewable,
  oldPathOf,
  pathOf,
  planChunks,
  sectionsOf,
} from '../chunk'
import { isBase } from '../coverage'
import {
  type Compared,
  type Delta,
  fetchDeltaDiff,
  knownAfter,
  mergedFiles,
  narrowDelta,
  storedChange,
  takenBack,
} from '../delta'
import { isDocsOnly, isDocsPath } from '../docs-only'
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
): Promise<(Delta & Compared) | null> {
  const from = last.headSha
  if (from === headSha) return { from, raw: '', own: '', hasMerge: false }
  const push = await fetchDeltaDiff(ref, from, headSha).catch(warnWithout('delta diff', null))
  if (push === null) return null
  const { raw, hasMerge } = push
  // Of a pull request that changes nothing any more there is nothing left to judge.
  const own = diff && (hasMerge ? narrowDelta(raw, diff, storedChange(last)) : raw)
  // The two diffs line up only while they end at the same commit; else nothing may be left out.
  const isAligned = own === raw || (await isStillHead(ref, headSha))
  return { from, raw, own: isAligned ? own : raw, hasMerge }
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
 * A file that the base branch changed as well is read as the pull request changes it now, beside
 * what the push takes back. All is read where the last review did not open a file read now.
 */
export async function planReading(input: PlanInput): Promise<ReadingPlan> {
  const { ref, head, diff, change, previous, options, chunkChars } = input
  const { unreviewedPaths, docsPaths = [] } = options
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
    return { delta: null, again: [], tookBack: [], plan: whole, leftUnread: [], leftOut, change }
  }

  const { begun, paired, ...both } = same
    ? { ...same, begun: [], paired: [] }
    : mergedFiles(last, change, { ...delta, hasMerge: push?.hasMerge })
  const isDocs = isDocsPush(delta, options)
  const own = isDocs ? [] : sectionsOf(delta.own)
  // Of a file that nobody reviews there is no more to see than its move, and that was shown.
  const again = both.again.filter((file) => isReviewable(file, unreviewedPaths))
  const isPassed = (file: string) => isDocs && isDocsPath(file, docsPaths)
  const merged = [...again, ...[...begun, ...paired].filter((file) => !isPassed(file))]
  const isMerged = (section: string) => merged.includes(pathOf(section))
  const reread = sectionsOf(diff).filter(isMerged)
  const extra = push?.hasMerge ? takenBack(own, reread, storedChange(last)) : []
  const plan = planChunks(
    [...own.filter((one) => !isMerged(one)), ...reread, ...extra].join(''),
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
    tookBack: extra.map(pathOf).filter((file) => again.includes(file)),
    plan: { ...plan, unread: [...plan.unread, ...leftUnread] },
    leftUnread: leftUnread.map(({ file }) => file),
    leftOut,
    change: knownAfter(last, change),
  }
}
