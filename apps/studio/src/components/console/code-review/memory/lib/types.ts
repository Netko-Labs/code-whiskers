import type { SearchSchemaInput } from '@tanstack/react-router'
import type { RefObject } from 'react'
import type {
  MemoryActivity,
  MemoryKind,
  MemoryNote,
  Organization,
  Repository,
} from '@/integrations/studio-api'
import type { ConsoleScope } from '../../../shared/console-scope'

export type MemoryTab = 'active' | 'retired' | 'activity'

/** What the page shows, kept in its address. */
export type MemorySearch = {
  tab?: Exclude<MemoryTab, 'active'>
  /** Several are separated by commas. */
  kind?: string
  q?: string
}

export type MemorySearchInput = { tab?: string; kind?: string; q?: string } & SearchSchemaInput

export type MemoryUpdate = (patch: Partial<MemorySearch>) => void

export type MemoryFilter = {
  scope: ConsoleScope
  kinds: MemoryKind[]
  query: string
}

export type KindMeta = {
  label: string
  plural: string
  /** Inside a sentence, after "a". */
  noun: string
  /** What it does to a review. */
  hint: string
}

export type KindGroup = {
  kind: MemoryKind
  notes: MemoryNote[]
}

/** Where a note applies: a repository, or none for all of the organization's. */
export type NotePlace = Pick<MemoryNote, 'organization' | 'repository'>

export type NoteOrigin = {
  who: string
  /** The pull request that taught it. */
  source: { label: string; href: string } | null
}

export type NoteReads = {
  count: string
  last: string | null
}

/** `id` set means editing that note; the installation is fixed once a note exists. */
export type NoteDraft = {
  id?: string
  kind: MemoryKind
  body: string
  installationId: string
  repositoryId: string
  paths: string
}

export type NoteSeed = Partial<Omit<NoteDraft, 'id'>>

export type MemoryState = {
  notes: MemoryNote[]
  organizations: Organization[]
  repositories: Repository[]
  isLoading: boolean
  isError: boolean
  retry: () => void
}

export type MemoryView = {
  search: MemorySearch
  update: MemoryUpdate
  filter: MemoryFilter
  tab: MemoryTab
  /** In scope, before the kind and text filters. */
  inScope: Record<Exclude<MemoryTab, 'activity'>, MemoryNote[]>
  isKnown: boolean
  /** A note written now would show in this scope. */
  canWrite: boolean
  isFiltered: boolean
  clear: () => void
  /** An empty note for where the console is looking. */
  blank: (seed?: NoteSeed) => NoteDraft
}

export type NoteDialogState = {
  draft: NoteDraft | null
  isOpen: boolean
  open: (draft: NoteDraft) => void
  close: () => void
  addButton: RefObject<HTMLButtonElement | null>
  /** Where the keyboard goes on closing; `true` is back to what opened it. */
  returnTo: () => HTMLElement | true
}

export type NoteChange =
  | { kind: 'retire'; note: MemoryNote }
  | { kind: 'restore'; note: MemoryNote }
  | { kind: 'delete'; note: MemoryNote }

export type NoteActions = {
  isPending: boolean
  run: (change: NoteChange) => void
}

/** One field an edit changed, before and after. */
export type FieldChange = {
  label: string
  from: string
  to: string
}

export type ActivityState = {
  entries: MemoryActivity[]
  isLoading: boolean
  isError: boolean
  retry: () => void
  undo: (entry: MemoryActivity) => void
  undoingId: string | null
}

export type NoteFormState = {
  draft: NoteDraft
  error: string | null
  isSaving: boolean
  update: (patch: Partial<NoteDraft>) => void
  submit: () => Promise<boolean>
}

export type MemoryPageProps = {
  search: MemorySearch
}

export type MemoryToolbarProps = {
  view: MemoryView
}

export type MemoryBodyProps = {
  state: MemoryState
  view: MemoryView
  onEdit: (draft: NoteDraft) => void
}

export type MemoryListProps = {
  notes: MemoryNote[]
  tab: MemoryNote['status']
  onEdit: (note: MemoryNote) => void
}

export type MemoryNoteRowProps = {
  note: MemoryNote
  actions: NoteActions
  onEdit: () => void
}

export type NoteEvidenceProps = {
  note: MemoryNote
}

export type MemoryNoteMenuProps = {
  note: MemoryNote
  onEdit: () => void
  actions: NoteActions
}

export type NotePlaceProps = {
  note: NotePlace & Pick<MemoryNote, 'paths'>
}

export type MemoryNoteDialogProps = {
  dialog: NoteDialogState
  state: MemoryState
}

export type NoteFormProps = {
  initial: NoteDraft
  state: MemoryState
  onDone: () => void
}

export type NoteScopeFieldsProps = {
  draft: NoteDraft
  state: MemoryState
  onChange: (patch: Partial<NoteDraft>) => void
}

export type KindPickerProps = {
  value: MemoryKind
  onChange: (kind: MemoryKind) => void
}

export type MemoryEmptyProps = {
  onWrite: (seed?: NoteSeed) => void
}

export type MemoryNothingProps = {
  view: MemoryView
  onWrite: () => void
}

export type MemoryElsewhereProps = {
  scope: ConsoleScope
}

export type MemoryNoMatchProps = {
  view: MemoryView
  what: 'note' | 'change'
}

export type MemoryActivityListProps = {
  view: MemoryView
  state: MemoryState
}

export type ActivityRowProps = {
  entry: MemoryActivity
  repositoryName: RepositoryNamer
  isUndoable: boolean
  isUndoing: boolean
  onUndo: () => void
}

export type RepositoryNamer = (id: number | null | undefined) => string | null
