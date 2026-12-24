import type { AriaAttributes, ReactElement, ReactNode } from 'react'
import type { Tone } from '@/components/shared/status'

export type RowDensity = 'default' | 'compact' | 'auto'

/** -1/1 step; `first`/`last` jump. */
export type RovingMove = -1 | 1 | 'first' | 'last'

/** Where focus last was in a list, and what held it there. */
export type RowPlace = { held: Element; row: HTMLElement; index: number }

export type DataListProps = {
  children: ReactNode
  label: string
  /** Rows stagger in on mount; turn off for lists that re-key on every keystroke. */
  isAnimated?: boolean
  isDivided?: boolean
  /** Inside a padded page: text lines up with the heading above, only the hover reaches past it. */
  isInset?: boolean
  className?: string
}

export type DataRowRenderProps = {
  className?: string
  children?: ReactNode
  'data-slot'?: string
  'data-selected'?: string
  'aria-current'?: AriaAttributes['aria-current']
}

export type DataRowProps = {
  /** The interactive element the row becomes, e.g. `<Link to=… />` or `<button type="button" />`. */
  render?: ReactElement<DataRowRenderProps>
  /**
   * A checkbox or menu of the row's own, placed absolutely over it. It sits beside the link: inside
   * it, a second control is invalid. `group-hover/item` tells it the row is hovered.
   */
  control?: ReactNode
  isSelected?: boolean
  /** A 1px severity rule on the left edge; never a filled row. */
  tone?: Tone
  density?: RowDensity
  className?: string
  children: ReactNode
}

export type DataRowPartProps = {
  children?: ReactNode
  className?: string
}

export type DataRowTextProps = {
  title: ReactNode
  description?: ReactNode
  className?: string
}

export type DataRowMetaProps = DataRowPartProps & {
  /** The first thing to go when the list is narrow. */
  isOptional?: boolean
}

export type DataGroupHeaderProps = {
  label: ReactNode
  count?: number
  isCollapsed?: boolean
  onToggle?: () => void
  actions?: ReactNode
  className?: string
}

/** The way to the part of a list that is not on screen yet. */
export type ListMore = {
  /** Plural, for the sentence that says the next ones did not load: `issues`. */
  noun: string
  isLoading?: boolean
  isError?: boolean
  onMore: () => void
  /** `Load more`, unless the list has better words. */
  label?: string
}

export type DataListFooterProps = {
  /** How much is on screen: `100 of 214 issues`. With nothing more to load, what to know of the list. */
  children?: ReactNode
  more?: ListMore | false
  /** As on the `DataList` above it. */
  isInset?: boolean
}

export type DataListSkeletonProps = {
  rows?: number
  density?: RowDensity
  /** As on the `DataList` it stands in for. */
  isInset?: boolean
  className?: string
}
