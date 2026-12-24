import type { MemoryKind, MemoryNote } from '@/integrations/studio-api'
import { searchText } from '../../../../shared/console-routing'
import {
  type ConsoleScope,
  isInScope,
  PROJECT_SCOPE_PREFIX,
} from '../../../../shared/console-scope'
import type { KindGroup, MemoryFilter, MemorySearch, MemorySearchInput, NotePlace } from '../types'
import { KIND_META, KIND_ORDER } from '../values'
import { originOf, placeOf } from './words'

export function kindsOf(value: string | undefined): MemoryKind[] {
  const wanted = (value ?? '').split(',')
  return KIND_ORDER.filter((kind) => wanted.includes(kind))
}

const kindValue = (kinds: MemoryKind[]): string | undefined => kinds.join(',') || undefined

export function parseMemorySearch(search: MemorySearchInput): MemorySearch {
  return {
    tab: search.tab === 'retired' || search.tab === 'activity' ? search.tab : undefined,
    kind: kindValue(kindsOf(searchText(search.kind))),
    q: searchText(search.q),
  }
}

export function toggleKind(value: string | undefined, kind: MemoryKind): string | undefined {
  const kinds = kindsOf(value)
  return kindValue(
    KIND_ORDER.filter((one) => (one === kind ? !kinds.includes(one) : kinds.includes(one))),
  )
}

/** A scope shows what a review there reads: the repository's own notes and its organization's. */
export function appliesIn(scope: ConsoleScope, { repository, organization }: NotePlace): boolean {
  if (!scope.value || repository) return isInScope(scope, { repository })
  const [owner] = (scope.repository ?? '').split('/')
  return owner?.toLowerCase() === organization.toLowerCase()
}

/** A project stands for the repository it is linked to, which only the project list knows. */
export const needsProjects = ({ value }: ConsoleScope): boolean =>
  !!value?.startsWith(PROJECT_SCOPE_PREFIX)

/** Every word has to be somewhere in the note, in any order. */
export function hasWords(texts: (string | null | undefined)[], query: string): boolean {
  const text = texts.join(' ').toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word))
}

export function isShown(note: MemoryNote, { scope, kinds, query }: MemoryFilter): boolean {
  if (kinds.length > 0 && !kinds.includes(note.kind)) return false
  if (!appliesIn(scope, note)) return false
  const { who, source } = originOf(note)
  const { label, plural } = KIND_META[note.kind]
  return hasWords(
    [note.body, placeOf(note), ...note.paths, who, source?.label, label, plural],
    query,
  )
}

/** Kinds in the order a review reads them; within one, the most used first. */
export function groupByKind(notes: MemoryNote[]): KindGroup[] {
  return KIND_ORDER.map((kind) => ({
    kind,
    notes: notes
      .filter((note) => note.kind === kind)
      .sort((a, b) => b.uses - a.uses || b.updatedAt.getTime() - a.updatedAt.getTime()),
  })).filter((group) => group.notes.length > 0)
}
