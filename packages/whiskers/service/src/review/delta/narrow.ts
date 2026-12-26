import {
  commentableLines,
  isAddition,
  isNameQuoted,
  oldPathOf,
  pathOf,
  readHunk,
  readSection,
  sectionsOf,
} from '../chunk'
import { isLeftAlone } from './fingerprint'
import type { KnownFile, OwnLines, ReadChange } from './types'

/** What a diff says of a file beside its lines. */
const NAME_OR_MODE = /^(?:old mode|new mode|rename from|rename to) .+$/gm
/** All that git says of one whose lines are as they were. */
const ONLY_NAME_OR_MODE =
  /^diff --git .+\n(?:(?:old mode|new mode|similarity index|rename from|rename to) .+\n)+$/

/** A removed line has no place at the head, so its neighbours stand for it. */
function touches(hunk: string, { shown, runs }: OwnLines): boolean {
  const read = readHunk(hunk)
  if (!read) return true
  return read.lines.some(({ sign, oldLine, newLine }) => {
    if (sign === ' ') return false
    const isTakenBack = runs.some(({ from, to }) => from <= oldLine && oldLine <= to)
    return isTakenBack || shown.has(newLine) || (sign === '-' && shown.has(newLine - 1))
  })
}

/** A run that only takes lines out has one place all the same: where they were. */
const runsIn = ({ starts, lengths }: KnownFile): OwnLines['runs'] =>
  starts.map((from, at) => ({ from, to: from + Math.max((lengths?.[at] ?? 0) - 1, 0) }))

function narrowSection(section: string, whole: string | undefined, lines: OwnLines): string {
  const { header, hunks } = readSection(section)
  const own = readSection(whole ?? '')
  const said = header.match(NAME_OR_MODE) ?? []
  const isSaid = isAddition(own.header) || said.some((line) => own.header.includes(line))
  if (hunks.length === 0 && said.length > 0) return isSaid ? section : ''
  const hasOwnLines = !ONLY_NAME_OR_MODE.test(whole ?? '')
  // The base branch brought it in this push, and the author gave it the name or the mode.
  if (whole && !hasOwnLines && isAddition(header)) return whole
  // Without hunks on either side there is nothing to tell the changes apart by.
  const isPlain = hunks.length === 0 || own.hunks.length === 0 || lines.shown.size === 0
  if (whole && isPlain && hasOwnLines) return section
  const kept = lines.isAll ? hunks : hunks.filter((hunk) => touches(hunk, lines))
  return kept.length > 0 || isSaid ? header + kept.join('') : ''
}

/**
 * The part of a delta that is the pull request's own, without what a merge from the base brought in.
 * Both diffs end at the same head, so a hunk is its own when it changes a line its diff shows, and a
 * name or a mode when its diff says the same. What the author takes back is in no diff any more: it
 * stands where the change had a run of lines when it was `read`. In a file that the base branch left
 * alone since then nobody has to look for that: every hunk is the author's.
 */
export function narrowDelta(delta: string, diff: string, read: ReadChange | null = null): string {
  const own = new Map(sectionsOf(diff).map((section) => [pathOf(section), section]))
  const lines = commentableLines(diff)
  const before = new Map(Object.entries(read?.files ?? {}))
  return sectionsOf(delta)
    .map((section) => {
      const file = pathOf(section)
      const whole = own.get(file)
      if (!whole && isNameQuoted(section)) return section
      const known = before.get(oldPathOf(section))
      return narrowSection(section, whole, {
        isAll: known !== undefined && isLeftAlone(known, section, whole),
        shown: lines.get(file) ?? new Set(),
        runs: known ? runsIn(known) : [],
      })
    })
    .join('')
}
