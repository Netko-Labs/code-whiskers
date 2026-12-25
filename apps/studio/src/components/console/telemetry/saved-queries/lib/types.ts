import type { ReactNode } from 'react'
import type { SavedQuery } from '@/integrations/studio-api'
import type { IssueListKind, IssueSearch } from '../../../issues'
import type { LogSearch } from '../../logs-explorer'
import type { TraceSearch } from '../../traces'

/** `scope` is present whenever the view was saved with one, even when that one is "everything". */
export type SavedPlace = { saved: string; scope?: string; org?: string }

export type SavedDestination =
  | { section: 'live-logs'; search: LogSearch & SavedPlace }
  | { section: 'traces'; search: TraceSearch & SavedPlace }
  | { section: 'issues'; kind: IssueListKind; search: IssueSearch & SavedPlace }

export type SavedQueryGroup = {
  key: 'mine' | 'team'
  label: string
  views: SavedQuery[]
}

export type SavedQueryActions = {
  isDeleting: boolean
  /** Rejects when it was not saved. */
  update: (saved: SavedQuery, patch: SavedQueryChange) => Promise<void>
  remove: (saved: SavedQuery) => Promise<boolean>
}

export type SavedQueryChange = {
  name?: string
  isShared: boolean
  installationId: number | null
}

export type SavedQueryRowProps = {
  saved: SavedQuery
  words: string
  isDeleting: boolean
  onEdit: (saved: SavedQuery) => void
  /** Whether it is gone. */
  onDelete: (saved: SavedQuery) => Promise<boolean>
}

export type DeleteQueryDialogProps = Pick<SavedQueryRowProps, 'saved' | 'onDelete'> & {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  isPending: boolean
}

export type SavedQueryLinkProps = {
  saved: SavedQuery
  className?: string
  children: ReactNode
}

export type SavedQueryListProps = {
  groups: SavedQueryGroup[]
  wordsOf: (saved: SavedQuery) => string
}

export type SavedQueryMenuProps = Pick<SavedQueryRowProps, 'saved' | 'onEdit'> & {
  onDelete: () => void
}
