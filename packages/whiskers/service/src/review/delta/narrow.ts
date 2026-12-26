import {
  commentableLines,
  isAddition,
  isDeletion,
  isNameQuoted,
  linesOf,
  oldPathOf,
  pathOf,
  readHunk,
  readSection,
  sectionsOf,
} from '../chunk'
import { isKnownAsAdded, isLeftAlone } from './fingerprint'
import type { KnownFile, OwnLines, ReadChange } from './types'

/** What a diff says of a file beside its lines. */
const NAME_OR_MODE = /^(?:old mode|new mode|rename from|rename to) .+$/gm
/** All that git says of one whose lines are as they were. */
const ONLY_NAME_OR_MODE =
  /^diff --git .+\n(?:(?:old mode|new mode|similarity index|rename from|rename to) .+\n)+$/

/** Whether the push undoes a header of the change, even where git splits a rename in two. */
function reversals(read: ReadChange | null) {
  const added = new Set<string>()
  const deleted = new Set<string>()
  const modes = new Map<string, string>()
  for (const { path, added: isNew, deleted: gone, renamedFrom, oldMode } of read?.headers ?? []) {
    if (isNew || renamedFrom) added.add(path)
    if (gone) deleted.add(path)
    if (renamedFrom) deleted.add(renamedFrom)
    if (oldMode) modes.set(path, oldMode)
  }
  return (section: string) => {
    const { header } = readSection(section)
    const was = oldPathOf(header)
    const file = pathOf(header)
    const mode = modes.get(was)
    return (
      (added.has(was) && (isDeletion(header) || was !== file)) ||
      (deleted.has(file) && (isAddition(header) || was !== file)) ||
      (mode !== undefined && header.split('\n').includes(`new mode ${mode}`))
    )
  }
}

/** Runs are in the order of their lines, and a formatter leaves tens of thousands in one file. */
function isInRun(runs: OwnLines['runs'], line: number): boolean {
  let [first, end] = [0, runs.length]
  while (first < end) {
    const middle = Math.floor((first + end) / 2)
    if ((runs[middle]?.from ?? line) <= line) first = middle + 1
    else end = middle
  }
  return (runs[first - 1]?.to ?? -1) >= line
}

/** A removed line has no place at the head, so its neighbours stand for it. */
function touches(hunk: string, { shown, runs }: OwnLines): boolean {
  const read = readHunk(hunk)
  if (!read) return true
  return read.lines.some(({ sign, oldLine, newLine }) => {
    if (sign === ' ') return false
    const isShown = shown.has(newLine) || (sign === '-' && shown.has(newLine - 1))
    return isShown || isInRun(runs, oldLine)
  })
}

/** A run that only takes lines out has one place all the same: where they were. */
const runsIn = ({ starts, lengths }: KnownFile): OwnLines['runs'] =>
  starts.map((from, at) => ({ from, to: from + Math.max((lengths?.[at] ?? 0) - 1, 0) }))

/**
 * The hunks of a push that take back what the change had in a file, where `whole`, its section now,
 * does not show it. Both end at the same lines, but start from different versions.
 */
function missingIn(push: string, whole: string, known: KnownFile): string {
  const runs = runsIn(known)
  const shown = new Set(linesOf(whole).map(({ newLine, text }) => `${newLine}:${text}`))
  const { header, hunks } = readSection(push)
  const kept = hunks.filter((hunk) => {
    const parsed = readHunk(hunk)
    if (!parsed) return true
    return parsed.lines.some(
      ({ sign, oldLine, newLine, text }) =>
        sign !== ' ' && isInRun(runs, oldLine) && !shown.has(`${newLine}:${text}`),
    )
  })
  return kept.length ? header + kept.join('') : ''
}

/** What the push takes back in files that are read whole, beside what those show of it. */
export function takenBack(push: string[], reread: string[], read: ReadChange | null): string[] {
  if (!read || !push.length || !reread.length) return []
  const reverses = reversals(read)
  const before = new Map(Object.entries(read.files))
  const now = new Map(reread.map((one) => [pathOf(one), one]))
  return push.flatMap((one) => {
    const whole = now.get(pathOf(one))
    const known = before.get(oldPathOf(one))
    if (!whole) return []
    const extra = known && missingIn(one, whole, known)
    if (extra) return extra
    return reverses(one) && !reverses(whole) ? readSection(one).header : []
  })
}

function narrowSection(
  section: string,
  whole: string | undefined,
  lines: OwnLines,
  reversed: boolean,
): string {
  const { header, hunks } = readSection(section)
  const own = readSection(whole ?? '')
  const said = header.match(NAME_OR_MODE) ?? []
  const isSaid =
    reversed || isAddition(own.header) || said.some((line) => own.header.includes(line))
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
 * alone since then nobody has to look for that: every hunk is the author's. And a file that is gone
 * went by the author when the base branch has it or never did, also when git pairs it with another.
 */
export function narrowDelta(delta: string, diff: string, read: ReadChange | null = null): string {
  const own = new Map(sectionsOf(diff).map((section) => [pathOf(section), section]))
  const onBase = new Set(sectionsOf(diff).map(oldPathOf))
  const lines = commentableLines(diff)
  const before = new Map(Object.entries(read?.files ?? {}))
  const reverses = reversals(read)
  return sectionsOf(delta)
    .map((section) => {
      const [file, was] = [pathOf(section), oldPathOf(section)]
      const { header } = readSection(section)
      const whole = own.get(file)
      const known = before.get(was)
      const isGone = onBase.has(was) || (was !== file && isKnownAsAdded(known))
      const reversed = reverses(section)
      if (
        !whole &&
        (isGone ||
          isNameQuoted(section) ||
          (reversed && (isAddition(header) || isDeletion(header))))
      )
        return section
      return narrowSection(
        section,
        whole,
        {
          isAll: known !== undefined && isLeftAlone(known, section, whole),
          shown: lines.get(file) ?? new Set(),
          runs: known ? runsIn(known) : [],
        },
        reversed,
      )
    })
    .join('')
}
