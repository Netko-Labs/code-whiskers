import type { ReactElement, ReactNode } from 'react'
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

type IssueMenuProps<T> = {
  trigger: ReactElement
  onSelect: (value: T) => void
  align?: 'start' | 'end'
}

/** Its children stand under the ways to resolve. */
export type IssueResolveMenuProps = IssueMenuProps<ResolveMode> & { children?: ReactNode }
export type IssueArchiveMenuProps = IssueMenuProps<ArchiveChoice> & KeyedMenuProps
export type IssueSnoozeMenuProps = IssueArchiveMenuProps
