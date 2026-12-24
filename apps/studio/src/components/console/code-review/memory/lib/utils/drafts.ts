import type { MemoryNote, MemoryNoteInput, Repository } from '@/integrations/studio-api'
import type { ConsoleScope } from '../../../../shared/console-scope'
import { BODY_MAX, BODY_MIN, PATH_MAX, PATHS_MAX, WHOLE_INSTALLATION } from '../constants'
import type { MemoryState, NoteDraft, NoteSeed } from '../types'

export const slugOf = ({ owner, name }: Pick<Repository, 'owner' | 'name'>): string =>
  `${owner}/${name}`

/** A new note starts where the console is looking: that repository, or at least its organization. */
export function newDraft(
  { organizations, repositories }: Pick<MemoryState, 'organizations' | 'repositories'>,
  scope: ConsoleScope,
  seed: NoteSeed = {},
): NoteDraft {
  const wanted = scope.repository?.toLowerCase()
  const repository = repositories.find((repo) => slugOf(repo).toLowerCase() === wanted)
  const organization =
    organizations.find(({ login }) => wanted?.startsWith(`${login.toLowerCase()}/`)) ??
    organizations[0]
  return {
    kind: 'context',
    body: '',
    installationId: String(repository?.installationId ?? organization?.installationId ?? ''),
    repositoryId: repository ? String(repository.id) : WHOLE_INSTALLATION,
    paths: '',
    ...seed,
  }
}

export function draftOf(note: MemoryNote): NoteDraft {
  return {
    id: note.id,
    kind: note.kind,
    body: note.body,
    installationId: String(note.installationId),
    repositoryId: note.repositoryId === null ? WHOLE_INSTALLATION : String(note.repositoryId),
    paths: note.paths.join(', '),
  }
}

/** Folders as typed: commas or new lines between globs, blanks dropped. */
export function parsePaths(text: string): string[] {
  return text
    .split(/[,\n]/)
    .map((path) => path.trim())
    .filter(Boolean)
}

/** The same limits studio's schema enforces, said before the round trip. */
export function draftError(draft: NoteDraft): string | null {
  const body = draft.body.trim()
  const paths = parsePaths(draft.paths)
  if (body.length < BODY_MIN) return 'Write the note as a sentence or two'
  if (body.length > BODY_MAX) return `Keep the note under ${BODY_MAX} characters`
  if (paths.length > PATHS_MAX) return `Name at most ${PATHS_MAX} folders`
  if (paths.some((path) => path.length > PATH_MAX)) return 'One of the folders is too long'
  if (!draft.id && !draft.installationId) return 'Pick the organization the note belongs to'
  return null
}

export function inputOf(draft: NoteDraft): MemoryNoteInput {
  return {
    installationId: Number(draft.installationId),
    repositoryId: draft.repositoryId === WHOLE_INSTALLATION ? null : Number(draft.repositoryId),
    kind: draft.kind,
    body: draft.body.trim(),
    paths: parsePaths(draft.paths),
  }
}

/** The note's own repository stays on offer when GitHub no longer lists it, or saving would move it. */
export function repositoryChoicesOf(
  draft: NoteDraft,
  { repositories, notes }: Pick<MemoryState, 'repositories' | 'notes'>,
): { value: string; label: string }[] {
  const choices = repositories
    .filter((repository) => String(repository.installationId) === draft.installationId)
    .map((repository) => ({ value: String(repository.id), label: slugOf(repository) }))
  const isListed = choices.some(({ value }) => value === draft.repositoryId)
  if (isListed || draft.repositoryId === WHOLE_INSTALLATION) return choices
  const linked = notes.find((note) => note.id === draft.id)?.repository
  return [{ value: draft.repositoryId, label: linked ?? 'Its repository' }, ...choices]
}
