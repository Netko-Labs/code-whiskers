import { isDeletion, oldPathOf, pathOf, readHunk, readSection, sectionsOf } from '../chunk'
import type { Place } from './types'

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

/** Whether `delta` wrote this line, by the number and the file name it has since. */
export function isWrittenIn(delta: string, file: string, line: number): boolean {
  return sectionsOf(delta)
    .filter((section) => pathOf(section) === file)
    .flatMap((section) => readSection(section).hunks)
    .some((hunk) =>
      readHunk(hunk)?.lines.some(({ sign, newLine }) => sign === '+' && newLine === line),
    )
}
