import type { ReactNode } from 'react'
import type { SavedQuery } from '@/integrations/studio-api'
import type { IssueListKind, IssueSearch } from '../../../issues'
import type { LogSearch } from '../../logs-explorer'
import type { TraceSearch } from '../../traces'

/** `scope` is present whenever the view was saved with one, even when that one is "everything". */
export type SavedPlace = { saved: string; scope?: string }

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
  update: (saved: SavedQuery, patch: SavedQueryChange) => Promise<boolean>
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
  onEdit: (saved: SavedQuery) => void
  onDelete: (saved: SavedQuery) => void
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

export type SavedQueryMenuProps = Omit<SavedQueryRowProps, 'words'>
