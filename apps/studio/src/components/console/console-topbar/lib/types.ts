import type { ComponentProps, ReactNode } from 'react'

export type Crumb = {
  label: string
  /** Ids and hashes read as evidence. */
  isMono?: boolean
  /** Earlier crumbs that are a page link back to it. */
  to?: string
  /** The page has no header of its own, so this crumb is its `h1`. */
  isHeading?: boolean
}

/** What the thing behind an id is called: a project or a rule by its name, a pull request by its number. */
export type RecordNameLookup = (id: string) => string | undefined

export type TopbarSlotProps = {
  children: ReactNode
}

export type TopbarNoteProps = TopbarSlotProps & {
  isTrouble?: boolean
}

export type NewLabelProps = {
  /** "rule", "project": what one of the page's rows is. */
  thing: string
}

export type ConsoleBreadcrumbsProps = {
  crumbs: Crumb[]
}

export type CrumbLinkProps = {
  crumb: Crumb
} & Pick<ComponentProps<'a'>, 'className' | 'children' | 'aria-label'>
