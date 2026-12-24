import { commentableLines, isNameQuoted, pathOf, readHunk, readSection, sectionsOf } from '../chunk'

/** A removed line has no place at the head, so its neighbours stand for it. */
function touches(hunk: string, lines: ReadonlySet<number>): boolean {
  const read = readHunk(hunk)
  if (!read) return true
  return read.lines.some(({ sign, newLine }) => {
    if (sign === ' ') return false
    return lines.has(newLine) || (sign === '-' && lines.has(newLine - 1))
  })
}

function narrowSection(section: string, own: string, lines: ReadonlySet<number>): string {
  const { header, hunks } = readSection(section)
  // Without hunks on either side there is nothing to tell the changes apart by.
  if (hunks.length === 0 || readSection(own).hunks.length === 0 || lines.size === 0) return section
  const kept = hunks.filter((hunk) => touches(hunk, lines))
  return kept.length > 0 ? header + kept.join('') : ''
}

/**
 * The part of a delta that is the pull request's own, without what a merge from the base brought in.
 * Both diffs end at the same head, so a hunk is its own when it changes a line its diff shows.
 */
export function narrowDelta(delta: string, diff: string): string {
  const own = new Map(sectionsOf(diff).map((section) => [pathOf(section), section]))
  const lines = commentableLines(diff)
  return sectionsOf(delta)
    .map((section) => {
      const file = pathOf(section)
      const whole = own.get(file)
      if (!whole) return isNameQuoted(section) ? section : ''
      return narrowSection(section, whole, lines.get(file) ?? new Set())
    })
    .join('')
}
