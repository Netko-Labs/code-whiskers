import { createHash } from 'node:crypto'
import { type Review, ReviewSchema } from '@code-whiskers/whiskers-domain'
import {
  type DiffHunk,
  type DiffLine,
  isAddition,
  isDeletion,
  oldPathOf,
  pathOf,
  readHunk,
  readSection,
  sectionsOf,
} from '../chunk'
import type {
  Compared,
  Delta,
  FileHeader,
  FileOfChange,
  HunkMove,
  KnownFile,
  MergedFiles,
  ReadChange,
} from './types'

/** Says how much of a renamed file stayed, which a line in another part of it changes. */
const SIMILARITY = /^(?:dis)?similarity index /
const BLOB_IDS = /^index (\w+)\.\.(\w+)/
/** Stands for the version of a file that is not there. */
const NO_VERSION = /^0+$/

/**
 * The lines that a hunk adds and takes out, each run of them by itself. Those around them are not
 * the change's: where the base branch wrote other ones, the file has another version.
 */
function runsOf({ lines }: DiffHunk): DiffLine[][] {
  const runs: DiffLine[][] = [[]]
  for (const line of lines) {
    if (line.sign === ' ') runs.push([])
    else runs.at(-1)?.push(line)
  }
  return runs.filter((run) => run.length > 0)
}

/** Changes git can show even when there are no lines. */
function headerChange(path: string, header: string): FileHeader | null {
  const added = isAddition(header)
  const deleted = isDeletion(header)
  const was = oldPathOf(header)
  const renamedFrom = was === path ? undefined : was
  const oldMode = /^old mode (\d+)$/m.exec(header)?.[1]
  if (!added && !deleted && !renamedFrom && !oldMode) return null
  return { path, added, deleted, renamedFrom, oldMode }
}

/**
 * One file of a change. Its text leaves out what a rebase writes anew: the numbers of the lines, and
 * the ids of its two versions. Those are all there is to tell a binary file by, so there they stay.
 */
function readFile(section: string): FileOfChange | null {
  const { header, hunks } = readSection(section)
  const read = hunks.map(readHunk)
  if (!read.every((hunk) => hunk !== null)) return null
  const path = pathOf(section)
  const said = header.split('\n').filter((line) => !SIMILARITY.test(line))
  const change = headerChange(path, header)
  if (read.length === 0) return { path, header: change, text: JSON.stringify(said), kept: null }
  const [, from, to] = said.flatMap((line) => BLOB_IDS.exec(line) ?? [])
  if (!from || !to) return null
  const runs = read.flatMap(runsOf)
  const text = JSON.stringify([
    said.map((line) => line.replace(BLOB_IDS, 'index')),
    runs.map((run) => run.map((line) => line.text)),
  ])
  const starts = runs.map(([first]) => first?.newLine ?? 0)
  const lengths = runs.map((run) => run.filter(({ sign }) => sign === '+').length)
  return { path, header: change, text, kept: { from, to, starts, lengths } }
}

/** A file that became a link is in a diff twice. What it was made from stands in the first of them. */
const firstOfEach = <T>(files: [path: string, found: T][]) => new Map(files.toReversed())

/**
 * What to know a change again by, on another commit or base branch: a fingerprint of the lines it
 * adds and takes out, and of each file which version it was made to, which one it leads to and where
 * each run of those lines begins. Null when there is no change, or none that can be read.
 */
export function changeIn(diff: string): ReadChange | null {
  const files = sectionsOf(diff).map(readFile)
  if (files.length === 0 || !files.every((file) => file !== null)) return null
  const texts = files.map(({ text }) => text).sort()
  return {
    fingerprint: createHash('sha256').update(texts.join('\n')).digest('hex'),
    headers: files.flatMap(({ header }) => header ?? []),
    files: Object.fromEntries(
      firstOfEach(files.flatMap(({ path, kept }) => (kept ? [[path, kept]] : []))),
    ),
  }
}

/** Whether the pull request had added a file when that was `known` of it. */
export const isKnownAsAdded = (known: { from: string } | undefined): boolean =>
  known !== undefined && NO_VERSION.test(known.from)

/** GitHub shortens the id of a version, and to more letters once the repository has grown. */
const isSameVersion = (one: string, other: string) => one.startsWith(other) || other.startsWith(one)

/**
 * Whether the base branch left a file alone since it was `read`. Its version is the one that the pull
 * request's diff, `whole`, starts from, or where that has no line of the file the one a push ends at.
 */
export function isLeftAlone(read: KnownFile, push: string, whole: string | undefined): boolean {
  const now = whole === undefined ? null : readFile(whole)
  const version = now?.kept?.from ?? readFile(push)?.kept?.to
  return version !== undefined && isSameVersion(read.from, version)
}

/**
 * Of two changes that read alike, the files made from another version now: the base branch changed
 * them as well. Null when the same version is changed at another line, for that is another change.
 * Two versions can have the same short id, but then the change does not lead to the same one again.
 */
export function rebasedFiles(then: ReadChange, now: ReadChange): string[] | null {
  const before = new Map(Object.entries(then.files))
  const rebased: string[] = []
  for (const [file, { from, to, starts }] of Object.entries(now.files)) {
    const known = before.get(file)
    if (!known) return null
    if (!isSameVersion(known.from, from)) rebased.push(file)
    else if (known.starts.join() !== starts.join()) return null
    else if (!isSameVersion(known.to, to)) rebased.push(file)
  }
  return rebased
}

/**
 * What a stored review knows of its change. Another version of the worker may have written the row.
 * What the schema makes of it has no file named `__proto__`, so it only judges.
 */
export const storedChange = ({ readChange }: Pick<Review, 'readChange'>): ReadChange | null =>
  ReviewSchema.shape.readChange.safeParse(readChange).success ? readChange : null

/**
 * What is known of a change when only what a push brought was looked at, after the `last` review: no
 * more than that one knew of its own.
 */
export function knownAfter(
  last: Pick<Review, 'readChange'>,
  now: ReadChange | null,
): ReadChange | null {
  const then = storedChange(last)
  return then && now && { ...now, fingerprint: then.fingerprint && now.fingerprint }
}

/**
 * The files of the change that the base branch changed as well since the `last` review: a merge in
 * this push made them from another version than the one they were read on, whatever they were called
 * then. Or it kept its own side, and no line of them is the author's: nobody has read what that takes
 * back. None where one of the two reviews is not sure of its change.
 */
export function mergedFiles(
  last: Pick<Review, 'readChange'>,
  now: ReadChange | null,
  { raw, own, hasMerge = true }: Pick<Delta, 'raw' | 'own'> & Partial<Pick<Compared, 'hasMerge'>>,
): MergedFiles {
  const then = storedChange(last)
  const merged: MergedFiles = { again: [], begun: [], paired: [] }
  if (!then || !now) return merged
  const before = new Map(Object.entries(then.files))
  const pushed = firstOfEach(sectionsOf(raw ?? '').map((section) => [pathOf(section), section]))
  const authors = new Set(sectionsOf(own).map(pathOf))
  const readOf = (section: string) => before.get(pathOf(section)) ?? before.get(oldPathOf(section))
  // That a file went stands only in the section of its new name, which may be shown as a new file.
  const moved = new Set(
    [...pushed].flatMap(([file, one]) => (oldPathOf(one) === file ? [] : oldPathOf(one))),
  )
  // Two files can have one version, as empty ones do, so this only says why a file is shown.
  const versions = hasMerge
    ? []
    : [...pushed.values()]
        .flatMap((section) => readOf(section) ?? readFile(section)?.kept ?? [])
        .map(({ from }) => from)
        .filter((from) => !NO_VERSION.test(from))
  for (const [file, { from }] of Object.entries(now.files)) {
    const section = pushed.get(file)
    const read = section ? readOf(section) : before.get(file)
    const known = read ?? (section && readFile(section)?.kept)
    const isKnown = known ? isSameVersion(known.from, from) : false
    if (isKnown && !moved.has(file)) continue
    if (authors.has(file)) (read && hasMerge ? merged.again : merged.begun).push(file)
    else if (isKnown || versions.some((one) => isSameVersion(one, from))) merged.paired.push(file)
    else merged.again.push(file)
  }
  return merged
}

/** Where the lines of a change went that is the same as before, with as many lines in each run. */
export function movesSince(then: ReadChange, now: ReadChange): ReadonlyMap<string, HunkMove[]> {
  const before = new Map(Object.entries(then.files))
  return new Map(
    Object.entries(now.files).map(([file, { starts, lengths = [] }]) => [
      file,
      starts.map((to, at) => ({
        from: before.get(file)?.starts[at] ?? to,
        to,
        length: lengths[at] ?? 0,
      })),
    ]),
  )
}
