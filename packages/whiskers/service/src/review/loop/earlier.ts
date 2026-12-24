import type { Finding } from '@code-whiskers/whiskers-domain'
import { isChangedIn, placeAfter } from '../delta'
import { newSideLines, quotedAt } from '../grounding'
import { BLOCKING_SEVERITIES } from '../render'
import { closestTo, isOpenBlocker, isRowOf, threadClaim, threadOfRow } from '../settle'
import type { PriorThread, ShownLine } from '../types'
import type { EarlierBlockers, EarlierInput, JudgedBlocker } from './types'

/** The blockers this review's findings are about: each speaks for the one worded most like it. */
function raisedAgain(
  { raised, threads }: EarlierInput,
  threadless: PriorThread[],
): ReadonlySet<PriorThread> {
  const standing = threads.filter((thread) => !thread.isFixed)
  return new Set(
    raised.flatMap(
      (finding) =>
        closestTo(finding, standing, threadClaim) ??
        closestTo(finding, threadless, threadClaim) ??
        [],
    ),
  )
}

/**
 * A blocker GitHub no longer shows on a current line, judged by the code: open until a push changes
 * its line. After a full read there is no push to look at, so the line it quotes speaks for it.
 */
function judge(
  blocker: PriorThread,
  row: Finding,
  { delta, unseen }: EarlierInput,
  shown: Map<string, ShownLine[]>,
): JudgedBlocker {
  const now = delta ? placeAfter(delta.raw, row.file, row.line) : row
  if (unseen.has(now.file)) return { open: { ...blocker, path: now.file } }
  if (!delta) {
    const lines = shown.get(row.file)
    if (!lines || !row.evidence) return {}
    const line = quotedAt({ evidence: row.evidence, line: null }, lines)
    return line === null ? { fixed: blocker } : { open: { ...blocker, line } }
  }
  // The pull request no longer changes this file, so nothing in it is its own to fix.
  if (!shown.has(now.file)) return isChangedIn(delta.raw, row.file) ? { fixed: blocker } : {}
  const isTouched = row.line === null ? isChangedIn(delta.own, row.file) : now.line === null
  return isTouched ? { fixed: blocker } : { open: { ...blocker, path: now.file, line: now.line } }
}

/**
 * The blockers of earlier rounds nobody answered and this review did not raise again: those still
 * open, whether or not it could see them, and those the push fixed. Not all of them have a thread.
 */
export function earlierBlockers(input: EarlierInput): EarlierBlockers {
  const { threads, diff } = input
  const rows = input.rows.filter((row) => BLOCKING_SEVERITIES.has(row.severity))
  const threadless = rows
    .filter((row) => !threads.some((thread) => !thread.isFixed && isRowOf(row, thread)))
    .map((row) => ({ blocker: threadOfRow(row), row }))
  const raised = raisedAgain(
    input,
    threadless.map(({ blocker }) => blocker),
  )
  const waiting = threads.filter((thread) => isOpenBlocker(thread) && !raised.has(thread))

  const shown = newSideLines(diff)
  const judged: JudgedBlocker[] = [
    ...waiting
      .filter((thread) => thread.isOutdated)
      .flatMap((blocker) => {
        const row = rows.find((candidate) => isRowOf(candidate, blocker))
        // Its code had changed already when somebody opened it again, so no change proves a fix.
        if (blocker.isReopened && !row?.line) return { open: { ...blocker, line: null } }
        return row ? judge(blocker, row, input, shown) : []
      }),
    ...threadless
      .filter(({ blocker }) => !raised.has(blocker))
      .map(({ blocker, row }) => judge(blocker, row, input, shown)),
  ]
  return {
    open: [
      ...waiting.filter((thread) => !thread.isOutdated),
      ...judged.flatMap(({ open }) => open ?? []),
    ],
    fixed: judged.flatMap(({ fixed }) => fixed ?? []),
  }
}
