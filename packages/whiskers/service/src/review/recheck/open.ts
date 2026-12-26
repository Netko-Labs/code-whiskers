import type { Finding, LlmFinding } from '@code-whiskers/whiskers-domain'
import { isDeletion, pathOf, sectionsOf } from '../chunk'
import { type Place, placeAfter, placeSince } from '../delta'
import { isListCut } from '../files-diff'
import { newSideLines, quotedAt } from '../grounding'
import { BLOCKING_SEVERITIES } from '../render'
import { closestTo, isOpenBlocker, isRowOf, threadClaim, threadOfRow } from '../settle'
import type { PriorThread } from '../types'
import { MIN_QUOTE_CHARS } from './constants'
import type { BlockerInput, Candidate, OpenBlocker, ShownLines } from './types'
import { deletedReason, leftReason, REASON_LOST } from './values'

/**
 * Where the code of a blocker went that GitHub shows on no current line. After a full read there is
 * no push to follow it through, so the line it quotes speaks for it. Null when the pull request no
 * longer changes its file, nor has the code in another one. A blocker about what was taken back is
 * in a file that it had left before.
 */
function followed(
  { thread, row }: Candidate,
  input: BlockerInput,
  shown: ShownLines,
): Place | null {
  const { before, delta, diff } = input
  const from = { file: row?.file ?? thread.path, line: row?.line ?? null }
  const hadLeft = before !== null && !Object.hasOwn(before.files, from.file)
  const evidence = row?.evidence ?? ''
  const quoteIn = (file: string) => quotedAt({ evidence, line: null }, shown.get(file) ?? [])
  const file = delta ? '' : placeAfter(diff, from.file, null).file
  const now = delta
    ? placeSince(delta, from.file, from.line)
    : { file, line: quoteIn(file), near: from.line ?? undefined }
  if (hadLeft || shown.has(now.file)) return now
  const elsewhere =
    evidence.trim().length < MIN_QUOTE_CHARS
      ? undefined
      : [...shown.keys()].find((path) => quoteIn(path) !== null)
  return elsewhere ? { file: elsewhere, line: quoteIn(elsewhere) } : null
}

/** Why nobody has to be asked about it, or null while only a look at the code can tell. */
function whyGone(
  { path, isFixed, isReopened }: PriorThread,
  now: Place | null,
  { diff }: BlockerInput,
): string | null {
  if (isFixed) return REASON_LOST
  // A person says that it still holds, so only the code itself can say otherwise.
  if (now || isReopened || isListCut(diff)) return null
  const isDeleted = sectionsOf(diff).some(
    (section) => pathOf(section) === path && isDeletion(section),
  )
  return isDeleted ? deletedReason(path) : leftReason(path)
}

function placed(candidate: Candidate, input: BlockerInput, shown: ShownLines): OpenBlocker {
  const { thread, row } = candidate
  // GitHub takes a while after a push to call a conversation outdated; the diff knows at once.
  const isChanged = shown.has(thread.path) || isListCut(input.diff)
  const isShown = thread.id !== undefined && !thread.isOutdated && isChanged
  const own = { file: thread.path, line: thread.line }
  const now: Place | null = isShown ? own : followed(candidate, input, shown)
  const { file, line, near = null } = now ?? { file: thread.path, line: null }
  return {
    thread: { ...thread, path: file, line },
    row,
    around: [line ?? near ?? thread.line].filter((at) => at !== null),
    gone: whyGone(thread, now, input),
    raised: [],
  }
}

/** A review that never ended closed it: no round that counts has let go of the row. */
const closedFor = (row: Finding, threads: PriorThread[]) =>
  row.threadUrl ? threads.find((thread) => thread.isFixed && isRowOf(row, thread)) : undefined

/**
 * Each finding speaks for the one blocker it is worded most like, if for any: in another file only for
 * one that has left its own.
 */
function withRaised(
  blockers: OpenBlocker[],
  others: PriorThread[],
  raised: LlmFinding[],
): OpenBlocker[] {
  const threads = blockers.map(({ thread }) => thread)
  const about = raised.map(
    (finding) =>
      closestTo(finding, [...threads.filter(({ id }) => id), ...others], threadClaim) ??
      closestTo(
        finding,
        threads.filter(({ id }) => !id),
        threadClaim,
      ),
  )
  return blockers.map((blocker) => {
    const again = raised.filter(
      ({ file }, at) =>
        about[at] === blocker.thread && (blocker.gone || file === blocker.thread.path),
    )
    const [moved] = blocker.gone ? again : []
    const thread = moved
      ? { ...blocker.thread, path: moved.file, line: moved.line }
      : blocker.thread
    const lines = again.flatMap(({ file, line }) => (file === thread.path && line ? [line] : []))
    return {
      ...blocker,
      thread,
      gone: moved ? null : blocker.gone,
      around: [...(moved ? [] : blocker.around), ...lines],
      raised: again,
    }
  })
}

/**
 * The blockers of earlier rounds that are still open: nobody with a say answered them, and no review
 * let go of them. Not all of them have a thread.
 */
export function openBlockers(input: BlockerInput): OpenBlocker[] {
  const { threads, raised, diff, known, answered } = input
  const rows = input.rows.filter((row) => BLOCKING_SEVERITIES.has(row.severity))
  const standing = threads.filter((thread) => !thread.isFixed)
  const candidates: Candidate[] = [
    ...threads.filter(isOpenBlocker).flatMap((thread) => {
      const row = rows.find((candidate) => isRowOf(candidate, thread))
      // The last review let go of it, and only its thread is still open. One that no round knows was
      // posted by a review that never ended, and one that is kept as answered was opened again.
      const isLetGo =
        !row &&
        thread.isOutdated &&
        !thread.isReopened &&
        !answered.some((earlier) => isRowOf(earlier, thread)) &&
        known.some((earlier) => isRowOf(earlier, thread))
      return isLetGo ? [] : [{ thread, row }]
    }),
    ...rows
      .filter((row) => !standing.some((thread) => isRowOf(row, thread)))
      .map((row) => ({ thread: closedFor(row, threads) ?? threadOfRow(row), row })),
  ]
  const shown = newSideLines(diff)
  const others = standing.filter((thread) => !candidates.some((one) => one.thread === thread))
  return withRaised(
    candidates.map((candidate) => placed(candidate, input, shown)),
    others,
    raised,
  )
}
