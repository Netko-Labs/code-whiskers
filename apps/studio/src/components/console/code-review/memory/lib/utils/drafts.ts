import type { MemoryNote, MemoryNoteInput, Repository } from '@/integrations/studio-api'
import { type ConsoleScope, organizationOf } from '../../../../shared/console-scope'
import { BODY_MAX, BODY_MIN, PATH_MAX, PATHS_MAX, WHOLE_INSTALLATION } from '../constants'
import type { MemoryState, NoteDraft, NoteProblems, NoteSeed } from '../types'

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
  const owner = organizationOf(scope)?.toLowerCase()
  const organization =
    organizations.find(({ login }) => login.toLowerCase() === owner) ?? organizations[0]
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

function bodyProblem(length: number): string | null {
  if (length < BODY_MIN) return 'Write it as a sentence or two.'
  return length > BODY_MAX ? `That is ${length} characters, and a note holds ${BODY_MAX}.` : null
}

function pathsProblem(paths: string[]): string | null {
  if (paths.length > PATHS_MAX)
    return `That is ${paths.length} folders, and a note holds ${PATHS_MAX}.`
  return paths.some((path) => path.length > PATH_MAX) ? 'One of the folders is too long.' : null
}

/** The same limits studio's schema enforces, said before the round trip and at the field they are for. */
export function problemsOf(draft: NoteDraft): NoteProblems {
  const body = bodyProblem(draft.body.trim().length)
  const paths = pathsProblem(parsePaths(draft.paths))
  return {
    ...(body && { body }),
    ...(paths && { paths }),
    ...(!draft.id && !draft.installationId && { installationId: 'Pick the one it belongs to.' }),
  }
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
