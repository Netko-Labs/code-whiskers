import type { MemoryKind } from '../shared/bot'
import { postToStudio, readFromStudio } from '../shared/studio'
import type { GivenNote, MemoryContext, MemoryNote } from './types'

/** Free text studio ranks notes against; long enough for a title and a page of file names. */
const QUERY_CHARS = 2_000
/**
 * Room by kind, so none can push out another: lessons pile up on their own, while a rule or a
 * "do not flag" note is a promise made to a person. A dozen rules of any length fit.
 */
const ROOM: { kinds: MemoryKind[]; chars: number }[] = [
  { kinds: ['rule'], chars: 9_000 },
  { kinds: ['dont_flag'], chars: 6_000 },
  { kinds: ['context', 'preference'], chars: 2_000 },
  { kinds: ['lesson'], chars: 1_500 },
]
/** A file the loop fixed often says so with its closest few. */
const LESSONS_PER_SCOPE = 3
/** Studio takes this many ids at once. */
const USED_BATCH = 100

const SECTIONS: { kind: MemoryKind; title: string }[] = [
  { kind: 'rule', title: 'Rules — a violation is a high-severity finding' },
  { kind: 'dont_flag', title: 'Do not flag — never report these, in any wording' },
  { kind: 'lesson', title: 'Lessons from earlier reviews — look harder here' },
  { kind: 'context', title: 'How this codebase works' },
  { kind: 'preference', title: 'Preferences — at most a low-severity suggestion' },
]

/** What the team and earlier reviews taught the reviewer; null when studio did not answer. */
export async function fetchMemory(
  repo: string,
  title: string,
  files: string[],
): Promise<MemoryNote[] | null> {
  const q = [title, ...files].join(' ').slice(0, QUERY_CHARS)
  const { value, isKnown } = await readFromStudio<MemoryNote[]>('memory', { repo, q }, [])
  return isKnown ? value : null
}

/**
 * A note's path is a glob, and also the name of a file or folder as it is spelled: `app/[slug]`
 * means the folder `[slug]` and all in it, where a glob alone reads one of four letters. The same
 * as `globMatches` in studio's MCP tools.
 */
function isAmong(path: string, files: string[]): boolean {
  const name = path.replace(/^(?:\.?\/)+|\/+$/g, '')
  const isWildcard = /\*[^/]*$/.test(name)
  const globs = [name, name.replace(/[[\]]/g, '\\$&'), name.replace(/[[\]{}]/g, '\\$&')]
    .flatMap((pattern) => (isWildcard ? [pattern] : [pattern, `${pattern}/**`]))
    .map((pattern) => new Bun.Glob(pattern))
  return files.some((file) => globs.some((glob) => glob.match(file)))
}

/** A note scoped to src/billing/** has nothing to say about a PR that never touches billing. */
export function memoryForFiles(notes: MemoryNote[], files: string[]): MemoryNote[] {
  return notes.filter((note) => {
    const scoped = note.paths.filter((path) => path !== '**' && path !== '*')
    return scoped.length === 0 || scoped.some((path) => isAmong(path, files))
  })
}

/** Narrower notes speak more directly to this diff: folder over repository over installation. */
function specificity(note: MemoryNote): number {
  return (note.paths.length > 0 ? 2 : 0) + (note.isRepositoryNote ? 1 : 0)
}

function lineOf(note: MemoryNote): string {
  const where = note.paths.length > 0 ? `(in ${note.paths.join(', ')}) ` : ''
  return `- ${where}${note.body.replace(/\s+/g, ' ').trim()}`
}

function byRelevance(a: MemoryNote, b: MemoryNote): number {
  return b.rank - a.rank || specificity(b) - specificity(a)
}

function fill(notes: MemoryNote[], budget: number): MemoryNote[] {
  const kept: MemoryNote[] = []
  const lessons = new Map<string, number>()
  let used = 0
  for (const note of notes) {
    const scope = note.kind === 'lesson' ? note.paths.join('\n') : ''
    const size = lineOf(note).length + 1
    if (used + size > budget || (lessons.get(scope) ?? 0) >= LESSONS_PER_SCOPE) continue
    if (scope) lessons.set(scope, (lessons.get(scope) ?? 0) + 1)
    kept.push(note)
    used += size
  }
  return kept
}

const given = ({ kind, body }: MemoryNote): GivenNote => ({ kind, body })

/**
 * Best full-text match first, then the narrowest scope, each kind in room of its own; what does
 * not fit is `skipped`, for people to be told.
 */
export function buildMemoryContext(notes: MemoryNote[]): MemoryContext {
  const ranked = notes.toSorted(byRelevance)
  const rooms = ROOM.map(({ kinds, chars }) => {
    const wanted = ranked.filter((note) => kinds.includes(note.kind))
    return { wanted, kept: fill(wanted, chars) }
  })
  const kept = rooms.flatMap((room) => room.kept)
  const skipped = rooms.flatMap((room) => room.wanted.filter((note) => !room.kept.includes(note)))
  const left = { skipped: skipped.map(given), skippedIds: skipped.map((note) => note.id) }
  if (kept.length === 0) return { text: '', noteIds: [], applied: [], ...left }

  const blocks = SECTIONS.map(({ kind, title }) => {
    const lines = kept.filter((note) => note.kind === kind).map(lineOf)
    return lines.length > 0 ? `### ${title}\n${lines.join('\n')}` : ''
  }).filter(Boolean)
  return {
    text: `## Team memory for this repository — follow it over your own defaults\n\n${blocks.join('\n\n')}`,
    noteIds: kept.map((note) => note.id),
    applied: kept.map(given),
    ...left,
  }
}

/** How often a note is read is how a human auditing memory tells signal from dead weight. */
export function markMemoryUsed(noteIds: string[]): void {
  for (let at = 0; at < noteIds.length; at += USED_BATCH) {
    void postToStudio('memory/used', { ids: noteIds.slice(at, at + USED_BATCH) })
  }
}
