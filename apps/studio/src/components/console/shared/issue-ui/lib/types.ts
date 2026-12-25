import type { ReactElement } from 'react'
import type { ResolveMode } from '@/integrations/studio-api'
import type { ArchiveChoice } from '../../issue-lifecycle'
import type { KeyedMenuProps } from '../../page-keys'

export type IssueCulpritProps = {
  culprit: string
  className?: string
}

/** Both parts together read as the culprit did. */
export type CulpritParts = {
  directory: string
  place: string
}

export type IssueMenuProps<T> = {
  trigger: ReactElement
  onSelect: (value: T) => void
  align?: 'start' | 'end'
}

export type IssueResolveMenuProps = IssueMenuProps<ResolveMode>
export type IssueArchiveMenuProps = IssueMenuProps<ArchiveChoice> & KeyedMenuProps
export type IssueSnoozeMenuProps = IssueArchiveMenuProps
