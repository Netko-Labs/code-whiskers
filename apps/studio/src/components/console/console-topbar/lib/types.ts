import type { ComponentProps, ReactNode } from 'react'
import type { SectionView } from '../../shared/console-model'

export type Crumb = {
  label: string
  /** Ids and hashes read as evidence. */
  isMono?: boolean
  /** Earlier crumbs that are a section link back to it. */
  section?: SectionView
  /** Earlier crumbs that are a plain console page link to its path. */
  to?: string
  /** The page has no header of its own, so this crumb is its `h1`. */
  isHeading?: boolean
}

export type ProjectNameLookup = (projectId: string) => string | undefined

export type TopbarSlotProps = {
  children: ReactNode
}

export type ConsoleBreadcrumbsProps = {
  crumbs: Crumb[]
}

export type CrumbLinkProps = {
  crumb: Crumb
} & Pick<ComponentProps<'a'>, 'className' | 'children' | 'aria-label'>
