import type { LinkProps } from '@tanstack/react-router'
import type { ReactNode } from 'react'

export type PageWidth = 'full' | 'default' | 'narrow'

export type PageProps = {
  children: ReactNode
  className?: string
}

export type PageBodyProps = {
  children: ReactNode
  width?: PageWidth
  className?: string
}

export type AnchorProps = {
  id: string
  children: ReactNode
}

export type PageHeaderProps = {
  title: ReactNode
  /** `h2` in a pane beside a list, where the top bar has the page's `h1`. */
  titleAs?: 'h1' | 'h2'
  description?: ReactNode
  /** The thing's own state, drawn: a `StateRing` or an `EnsoGauge`. */
  lead?: ReactNode
  /** Evidence under the title: ids, counts, badges. */
  meta?: ReactNode
  actions?: ReactNode
  className?: string
}

type PageTabItem = {
  key: string
  label: string
  count?: number
  /** `count` is the least there are: "151+". */
  isFloor?: boolean
  isActive: boolean
  /** A tab that is a page of its own links to it; any other changes the one it is on. */
  to?: LinkProps['to']
  onSelect?: () => void
}

export type PageTabProps = {
  item: PageTabItem
}

export type PageTabsProps = {
  items: PageTabItem[]
  label: string
  /** `toolbar` fills the height of a `Toolbar` row, so the active rule sits on its hairline. */
  placement?: 'header' | 'toolbar'
  className?: string
}

export type SectionProps = {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}

export type KeyValueListProps = {
  children: ReactNode
}

export type KeyValueProps = {
  label: ReactNode
  children: ReactNode
  isMono?: boolean
  className?: string
}

export type SettingRowProps = {
  label: ReactNode
  description?: ReactNode
  /** Makes the label a <label> for the control on the right. */
  htmlFor?: string
  children?: ReactNode
  className?: string
}

/** The parts the page's header will have. */
export type PageHeaderSkeletonProps = {
  hasLead?: boolean
  hasDescription?: boolean
  hasMeta?: boolean
}

export type SectionSkeletonProps = {
  children: ReactNode
}

export type SkeletonRowsProps = {
  rows?: number
  className?: string
}
