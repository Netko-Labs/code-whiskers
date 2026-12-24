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
    if (hit) return { file: now, line: hit.sign === '-' ? null : hit.newLine }
    for (const { sign } of lines) {
      if (sign === '+') shift += 1
      if (sign === '-') shift -= 1
    }
  }
  return { file: now, line: line + shift }
}

/** Whether `delta` changes lines of a file, by its old name or its new one: a rename alone does not. */
export function isChangedIn(delta: string, file: string): boolean {
  return sectionsOf(delta).some(
    (section) =>
      [pathOf(section), oldPathOf(section)].includes(file) && readSection(section).hunks.length > 0,
  )
}
