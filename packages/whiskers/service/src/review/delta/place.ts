import { isDeletion, oldPathOf, pathOf, readHunk, readSection, sectionsOf } from '../chunk'
import type { Delta, HunkMove, Place } from './types'

/** Where a line of the last reviewed commit, or a file, is once `delta` is on top of it. */
export function placeAfter(delta: string, file: string, line: number | null): Place {
  const section = sectionsOf(delta).find((candidate) => oldPathOf(candidate) === file)
  if (!section) return { file, line }
  const { header, hunks } = readSection(section)
  if (isDeletion(header)) return { file, line: null }
  const now = pathOf(section)
  if (line === null) return { file: now, line }
  let shift = 0
  for (const text of hunks) {
    const lines = readHunk(text)?.lines ?? []
    if ((lines[0]?.oldLine ?? 0) > line) break
    const hit = lines.find((shown) => shown.sign !== '+' && shown.oldLine === line)
    if (hit?.sign === '-') return { file: now, line: null, near: hit.newLine }
    if (hit) return { file: now, line: hit.newLine }
    for (const { sign } of lines) {
      if (sign === '+') shift += 1
      if (sign === '-') shift -= 1
    }
  }
  return { file: now, line: line + shift }
}

/** How far a line was from a run of changed ones: 0 in it, 1 right beside it. */
const distanceTo = ({ from, length }: HunkMove, line: number): number =>
  line < from ? from - line : Math.max(0, line - from - length + 1)

/**
 * The same for all a review can go on from. In a change that is the same a line went with the run of
 * changed lines it is in, or else nearest to: the base branch may have written between two of them.
 */
export function placeSince(delta: Delta, file: string, line: number | null): Place {
  if (delta.raw !== null) return placeAfter(delta.raw, file, line)
  if (line === null) return { file, line }
  const [run] = [...(delta.moves?.get(file) ?? [])].sort(
    (one, other) => distanceTo(one, line) - distanceTo(other, line),
  )
  return { file, line: run ? line - run.from + run.to : line }
}

/** Whether `delta` wrote this line, by the number and the file name it has since. */
export function isWrittenIn(delta: string, file: string, line: number): boolean {
  return sectionsOf(delta)
    .filter((section) => pathOf(section) === file)
    .flatMap((section) => readSection(section).hunks)
    .some((hunk) =>
      readHunk(hunk)?.lines.some(({ sign, newLine }) => sign === '+' && newLine === line),
    )
}
