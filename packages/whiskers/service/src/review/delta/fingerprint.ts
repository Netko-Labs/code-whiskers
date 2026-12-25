import { createHash } from 'node:crypto'
import { type Review, ReviewSchema } from '@code-whiskers/whiskers-domain'
import { oldPathOf, pathOf, readHunk, readSection, sectionsOf } from '../chunk'
import type { FileOfChange, HunkMove, ReadChange } from './types'

/** Says how much of a renamed file stayed, which a line in another part of it changes. */
const SIMILARITY = /^(?:dis)?similarity index /
const BLOB_IDS = /^index (\w+)\.\.(\w+)/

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
  if (read.length === 0) return { path, text: JSON.stringify(said), kept: null }
  const [, from, to] = said.flatMap((line) => BLOB_IDS.exec(line) ?? [])
  if (!from || !to) return null
  const text = JSON.stringify([
    said.map((line) => line.replace(BLOB_IDS, 'index')),
    read.map(({ heading, lines }) => [heading, ...lines.map((line) => line.text)]),
  ])
  return { path, text, kept: { from, to, starts: read.map(({ lines }) => lines[0]?.newLine ?? 0) } }
}

/** A file that became a link is in a diff twice. What it was made from stands in the first of them. */
const firstOfEach = <T>(files: [path: string, found: T][]) => new Map(files.toReversed())

/**
 * What to know a change again by, on another commit or base branch: a fingerprint of its lines and
 * those around them, and of each file which version it was made to, which one it leads to and where
 * its hunks begin. Null when there is no change, or none that can be read.
 */
export function changeIn(diff: string): ReadChange | null {
  const files = sectionsOf(diff).map(readFile)
  if (files.length === 0 || !files.every((file) => file !== null)) return null
  const texts = files.map(({ text }) => text).sort()
  return {
    fingerprint: createHash('sha256').update(texts.join('\n')).digest('hex'),
    files: Object.fromEntries(
      firstOfEach(files.flatMap(({ path, kept }) => (kept ? [[path, kept]] : []))),
    ),
  }
}

/** GitHub shortens the id of a version, and to more letters once the repository has grown. */
const isSameVersion = (one: string, other: string) => one.startsWith(other) || other.startsWith(one)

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

/** Whether two diffs are about one change on one version of the files. */
export const isOneChange = (one: ReadChange, other: ReadChange): boolean =>
  one.fingerprint === other.fingerprint && rebasedFiles(one, other)?.length === 0

/**
 * What a stored review knows of its change. Another version of the worker may have written the row.
 * What the schema makes of it has no file named `__proto__`, so it only judges.
 */
export const storedChange = ({ readChange }: Pick<Review, 'readChange'>): ReadChange | null =>
  ReviewSchema.shape.readChange.safeParse(readChange).success ? readChange : null

/**
 * What is known of a change when only what a push brought was looked at, after the `last` review:
 * nothing, where that one was not sure of its own. Each file keeps the version it was read as a change
 * of, whatever it was called: where a merge brought another one, a rebase will have it read. A file is
 * left out that is part of the change since, though no line of it was in the push: nobody read it.
 */
export function knownAfter(
  last: Pick<Review, 'readChange'>,
  now: ReadChange | null,
  push: string,
): ReadChange | null {
  const then = storedChange(last)
  if (!then || !now) return null
  const before = new Map(Object.entries(then.files))
  const pushed = firstOfEach(sectionsOf(push).map((section) => [pathOf(section), section]))
  const files = Object.entries(now.files).flatMap(([file, kept]) => {
    const section = pushed.get(file)
    const known =
      before.get(file) ?? (section && (before.get(oldPathOf(section)) ?? readFile(section)?.kept))
    return known ? [[file, { ...kept, from: known.from }] as const] : []
  })
  return { ...now, files: Object.fromEntries(files) }
}

/** Where the hunks of a change went that is the same as before. */
export function movesSince(then: ReadChange, now: ReadChange): ReadonlyMap<string, HunkMove[]> {
  const before = new Map(Object.entries(then.files))
  return new Map(
    Object.entries(now.files).map(([file, { starts }]) => [
      file,
      starts.map((to, at) => ({ from: before.get(file)?.starts[at] ?? to, to })),
    ]),
  )
}
