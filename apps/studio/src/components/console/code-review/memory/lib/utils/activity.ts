import type { MemoryActivity, MovedFindings, Repository } from '@/integrations/studio-api'
import { failureReason } from '@/shared/failure-reason'
import { slugOf } from '@/shared/github-url'
import type { FieldChange, MemoryFilter, NoteChange, RepositoryNamer } from '../types'
import { ACTION_VERB, KIND_META } from '../values'
import { appliesIn, hasWords } from './filters'
import { personOf, placeOf } from './words'

const snapshotOf = (entry: MemoryActivity) => entry.after ?? entry.before

/** A snapshot keeps the repository's id; one that is gone has no name left to show. */
export function repositoryNamer(repositories: Repository[]): RepositoryNamer {
  const names = new Map(repositories.map((repository) => [repository.id, slugOf(repository)]))
  return (id) => (id ? (names.get(id) ?? null) : null)
}

/** "Mina Okafor retired a rule": one line per change. */
export function describeActivity(entry: MemoryActivity): string {
  const snapshot = snapshotOf(entry)
  const noun = snapshot ? KIND_META[snapshot.kind].noun : 'note'
  return `${personOf(entry.actorName)} ${ACTION_VERB[entry.action]} a ${noun}`
}

export function placeOfEntry(entry: MemoryActivity, nameOf: RepositoryNamer): string {
  const id = snapshotOf(entry)?.repositoryId
  const repository = nameOf(id)
  if (id && !repository) return 'a repository that is not connected'
  return placeOf({ repository, organization: entry.organization })
}

/** The end of the sentence `describeActivity` starts. */
export function wherePhraseOf(entry: MemoryActivity, nameOf: RepositoryNamer): string {
  const place = placeOfEntry(entry, nameOf)
  return snapshotOf(entry)?.repositoryId ? `in ${place}` : `for ${place.replace('Every', 'every')}`
}

/** What an edit changed besides the text, which reads better in full. */
export function changesOf(entry: MemoryActivity, nameOf: RepositoryNamer): FieldChange[] {
  const { before, after } = entry
  if (!before || !after) return []
  const place = (snapshot: typeof before) =>
    placeOfEntry({ ...entry, before: null, after: snapshot }, nameOf)
  const folders = (snapshot: typeof before) =>
    snapshot.paths?.map((path) => `\`${path}\``).join(', ') || 'every file'
  return [
    { label: 'Kind', from: KIND_META[before.kind].label, to: KIND_META[after.kind].label },
    { label: 'Applies to', from: place(before), to: place(after) },
    { label: 'Folders', from: folders(before), to: folders(after) },
  ].filter(({ from, to }) => from !== to)
}

export function isEntryShown(
  entry: MemoryActivity,
  { scope, kinds, query }: MemoryFilter,
  nameOf: RepositoryNamer,
): boolean {
  const snapshot = snapshotOf(entry)
  if (kinds.length > 0 && (!snapshot || !kinds.includes(snapshot.kind))) return false
  const repository = nameOf(snapshot?.repositoryId)
  const isPlaced = !snapshot?.repositoryId || repository !== null
  if (
    scope.value &&
    !(isPlaced && appliesIn(scope, { repository, organization: entry.organization }))
  )
    return false
  const texts = [describeActivity(entry), placeOfEntry(entry, nameOf), entry.before?.body]
  return hasWords([...texts, entry.after?.body, ...(snapshot?.paths ?? [])], query)
}

/** A note that is gone comes back through the change that took it away, and no other. */
export function canUndo(
  { action, before, after, undoneAt }: MemoryActivity,
  isNoteThere: boolean,
): boolean {
  if (undoneAt || (after && !isNoteThere)) return false
  return before !== null || action === 'created' || action === 'undone'
}

const DONE: Record<NoteChange['kind'], string> = {
  retire: 'Retired. Reviews stop reading it.',
  restore: 'Back in use. The next review reads it.',
  delete: 'Note deleted',
}
const FAILED: Record<NoteChange['kind'], string> = {
  retire: 'Not retired',
  restore: 'Not brought back',
  delete: 'Not deleted',
}

/** A finding ignored on GitHub is dismissed while the note it left stands, and open without it. */
function andFindings(said: string, findings: MovedFindings): string {
  if (!findings) return said
  const { status, count } = findings
  const which =
    count === 1 ? 'The finding it came from is' : `The ${count} findings it came from are`
  return `${said.replace(/\.?$/, '.')} ${which} ${status} again.`
}

export const changeWords = ({ kind }: NoteChange, findings: MovedFindings): string =>
  andFindings(DONE[kind], findings)

export const undoneWords = (findings: MovedFindings): string =>
  andFindings('Change undone', findings)

export const changeFailureWords = ({ kind }: NoteChange, error: unknown): string =>
  `${FAILED[kind]}: ${failureReason(error)}`
