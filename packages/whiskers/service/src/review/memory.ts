import { postToStudio, readFromStudio } from './studio-client'
import type { GivenNote, MemoryContext, MemoryKind, MemoryNote } from './types'

/** Free text studio ranks notes against; long enough for a title and a page of file names. */
const QUERY_CHARS = 2_000
/** As much as the repository's own conventions get: a dozen rules of any length fit. */
const RULES_BUDGET_CHARS = 9_000
const NOTES_BUDGET_CHARS = 2_000
/** Studio takes this many ids at once. */
const USED_BATCH = 100

const SECTIONS: { kind: MemoryKind; title: string }[] = [
  { kind: 'rule', title: 'Rules — a violation is a high-severity finding' },
  { kind: 'dont_flag', title: 'Do not flag — never report these, in any wording' },
  { kind: 'lesson', title: 'Lessons from earlier reviews — look harder here' },
  { kind: 'context', title: 'How this codebase works' },
  { kind: 'preference', title: 'Preferences — at most a low-severity suggestion' },
]

/** What the team and earlier reviews taught the reviewer about this repository. */
export async function fetchMemory(repo: string, title: string, files: string[]) {
  const q = [title, ...files].join(' ').slice(0, QUERY_CHARS)
  const { value } = await readFromStudio<MemoryNote[]>('memory', { repo, q }, [])
  return value
}

/** A note scoped to src/billing/** has nothing to say about a PR that never touches billing. */
export function memoryForFiles(notes: MemoryNote[], files: string[]): MemoryNote[] {
  return notes.filter((note) => {
    const scoped = note.paths.filter((path) => path !== '**' && path !== '*')
    if (scoped.length === 0) return true
    return scoped.some((path) => {
      const glob = new Bun.Glob(path)
      return files.some((file) => glob.match(file))
    })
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
  let used = 0
  for (const note of notes) {
    const size = lineOf(note).length + 1
    if (used + size > budget) continue
    kept.push(note)
    used += size
  }
  return kept
}

const given = ({ kind, body }: MemoryNote): GivenNote => ({ kind, body })

/** The rules among notes as a review stores them: breaking one blocks a merge. */
export function rulesAmong(notes: { kind: string; body: string }[]): string[] {
  return notes.flatMap(({ kind, body }) => (kind === 'rule' ? [body] : []))
}

/**
 * Best full-text match first, then the narrowest scope. Rules have room of their own, so no other
 * note can push one out; what does not fit either way is `skipped`, for people to be told.
 */
export function buildMemoryContext(notes: MemoryNote[]): MemoryContext {
  const ranked = notes.toSorted(byRelevance)
  const rules = ranked.filter((note) => note.kind === 'rule')
  const others = ranked.filter((note) => note.kind !== 'rule')
  const kept = [...fill(rules, RULES_BUDGET_CHARS), ...fill(others, NOTES_BUDGET_CHARS)]
  const skipped = [...rules, ...others].filter((note) => !kept.includes(note))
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
