import { isDeletion, isNameBroken, linesOf, pathOf, readSection, sectionsOf } from './sections'

/**
 * Map of file -> line numbers that actually exist on the new side of the diff.
 * GitHub rejects review comments anchored to lines outside the hunks, or to a file it
 * does not know by that name, so findings pointing elsewhere get demoted to the summary.
 */
export function commentableLines(diff: string): Map<string, Set<number>> {
  const map = new Map<string, Set<number>>()
  for (const section of sectionsOf(diff)) {
    if (isDeletion(readSection(section).header) || isNameBroken(section)) continue
    const name = pathOf(section)
    const lines = map.get(name) ?? new Set<number>()
    for (const { sign, newLine } of linesOf(section)) if (sign !== '-') lines.add(newLine)
    map.set(name, lines)
  }
  return map
}
