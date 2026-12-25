import type { CatExpressionName } from '@code-whiskers/ui/brand'
import type { LinkProps } from '@tanstack/react-router'
import type { ReactNode } from 'react'

export type EmptyStateSize = 'page' | 'inline'

export type EmptyStateProps = {
  title: string
  description?: ReactNode
  expression?: CatExpressionName
  /** Replaces the cat, e.g. a platform mark; keep it monochrome. */
  illustration?: ReactNode
  /** The one primary next step: a solid button or link. */
  action?: ReactNode
  /** A quieter link, e.g. docs or "send a test event". */
  secondary?: ReactNode
  size?: EmptyStateSize
  /** It stands where a record's own title would, so its title is the page's h1. */
  isPageTitle?: boolean
  className?: string
  children?: ReactNode
}

export type ErrorStateProps = {
  /** Names what is missing: "Releases did not load", "The release did not load". */
  title: string
  description?: ReactNode
  onRetry?: () => void
  size?: EmptyStateSize
  isPageTitle?: boolean
  className?: string
}

export type SaysWhyProps = {
  children: ReactNode
}

export type NoMatchTextInput = {
  /** One of what the list holds, e.g. "release". */
  noun: string
  /** The words that were searched for. */
  query: string
  /** A menu or a toggle narrows the list too. */
  isFiltered: boolean
}

export type NoMatchesProps = Pick<NoMatchTextInput, 'noun'> &
  Partial<NoMatchTextInput> & {
    /** Instead of the sentence made of those, where the page knows more. */
    description?: string
    onClear: () => void
    /** The way to something that does match, when there is one: before clearing. */
    action?: ReactNode
    /** A wider place to look that may hold nothing either: after it. */
    secondary?: ReactNode
  }

export type NotFoundProps = {
  /** What it is, e.g. "Release". */
  noun: string
  description?: string
  /** The list it would be on. Left out in a pane beside that list. */
  back?: { to: LinkProps['to']; label: string }
  isPageTitle?: boolean
}

export type LoadNoteProps = {
  children: ReactNode
  /** Still on its way, not failed: the ring turns and there is nothing to retry. */
  isPending?: boolean
  /** Across the page, over the list it is about. */
  isStrip?: boolean
  onRetry?: () => void
  className?: string
}
