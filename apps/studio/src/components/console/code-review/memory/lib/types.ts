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
import type { DialogSubject } from '../../../shared/form-dialog'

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

export type NoteDialogState = Omit<DialogSubject<NoteDraft>, 'subject'> & {
  draft: NoteDraft | null
  /** Has the focus after a first note, which takes the empty page's button along. */
  addButton: RefObject<HTMLButtonElement | null>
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

/** What is missing or too long, by the field it is in. */
export type NoteProblems = Partial<Record<'body' | 'paths' | 'installationId', string>>

export type NoteFormState = {
  draft: NoteDraft
  /** Shown once a save was tried, then kept up to date while typing. */
  problems: NoteProblems
  /** What went wrong that no field can fix. */
  failure: string | null
  isSaving: boolean
  update: (patch: Partial<NoteDraft>) => void
  submit: () => void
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

export type MemoryListHeaderProps = {
  tab: MemoryNote['status']
}

export type MemorySkeletonProps = {
  tab: MemoryTab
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
  problems: NoteProblems
  onChange: (patch: Partial<NoteDraft>) => void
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
