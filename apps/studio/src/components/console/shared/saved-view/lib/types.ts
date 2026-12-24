import type { ReactNode } from 'react'
import type { SavedQuery, SavedQuerySection } from '@/integrations/studio-api'

export type ViewParams = Record<string, unknown>

export type ReadParams = (params: ViewParams) => ViewParams

export type SaveViewProps = {
  section: SavedQuerySection
  /** The page's whole search, restored verbatim when the view is opened. */
  params: ViewParams
  /** How the page reads an address, older ones too: `tab: 1` of a log view is two levels today. */
  read: ReadParams
  suggestion: string
}

/** What a person decides about a view; its filters come from the page. */
export type ViewDraft = {
  name: string
  isShared: boolean
  installationId: number | null
}

/** An organization a view can be shared with. */
export type ViewTeam = {
  installationId: number
  login: string
}

export type ViewTeams = {
  teams: ViewTeam[]
  /** They could not be read, which is not the same as belonging to none. */
  isMissing: boolean
  retry: () => void
}

export type OpenedView = {
  saved: SavedQuery
  isChanged: boolean
}

export type SavedViewState = {
  /** The view this page was opened from, if any. */
  opened: OpenedView | null
  words: string
  /** The organization the console is scoped to, the likely one to share with. */
  scopeOwner: string | null
  isUpdating: boolean
  update: () => void
  create: (draft: ViewDraft) => Promise<boolean>
}

export type OpenedViewMenuProps = {
  opened: OpenedView
  isUpdating: boolean
  onUpdate: () => void
  onSaveAsNew: () => void
}

export type ViewDialogProps = {
  isOpen: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  submitLabel: string
  initial: ViewDraft
  /** Preselected when sharing is switched on. */
  preferredTeam?: string | null
  onSubmit: (draft: ViewDraft) => Promise<boolean>
}

export type ViewFormProps = Omit<ViewDialogProps, 'isOpen' | 'title' | 'description'>

export type ViewShareFieldProps = {
  draft: ViewDraft
  teams: ViewTeam[]
  preferredTeam?: string | null
  onChange: (patch: Partial<ViewDraft>) => void
}

/** Turns one saved filter into words; `null` says nothing. */
export type FilterWords = (value: unknown) => string | null
