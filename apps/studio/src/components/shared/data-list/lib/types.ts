import type { AriaAttributes, KeyboardEvent, ReactElement, ReactNode, RefObject } from 'react'

/** `columns` is one line beside several columns of its own; `auto` has two lines at any width. */
export type RowDensity = 'default' | 'compact' | 'columns' | 'auto'

/** -1/1 step; `first`/`last` jump. */
export type RovingMove = -1 | 1 | 'first' | 'last'

/** Where focus last was among the rows of that moment, and what held it there. */
export type RowPlace = { held: Element; rows: HTMLElement[]; index: number }

export type ListKeys<List extends HTMLElement> = {
  'data-slot': 'data-list'
  ref: RefObject<List | null>
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

export type DataListProps = {
  children: ReactNode
  label: string
  /** The page walks it itself, as the inbox does by address: `j` from elsewhere is not the list's. */
  hasOwnKeys?: boolean
  /** Rows stagger in on mount; turn off for lists that re-key on every keystroke. */
  isAnimated?: boolean
  /** Inside a padded page: text lines up with the heading above, only the hover reaches past it. */
  isInset?: boolean
  className?: string
}

/** The rows of one group that are drawn; `group` is the whole of it, for its count. */
export type GroupRows<Group, Row> = {
  group: Group
  rows: Row[]
}

export type Stretch = {
  limit: number
  hasMore: boolean
  showMore: () => void
}

export type LongListProps<Group, Row> = Omit<DataListProps, 'children'> & {
  /** A list without groups is one group. */
  groups: Group[]
  rowsOf: (group: Group) => Row[]
  /** `note`; `many` where an s is not enough. */
  noun: string
  many?: string
  /** What to know of the list, said once all of it is there. */
  footer?: ReactNode
  children: (group: Group, rows: Row[]) => ReactNode
}

type DataRowRenderProps = {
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
  /** What the row opens in place, a `DataRowDetail`: pass it only while the row is open. */
  detail?: ReactNode
  isSelected?: boolean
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
  /** Facts with a dot between them, in place of a description. A narrow row shows all of them. */
  facts?: string
  description?: ReactNode
  /** In a narrow row the description takes the lines it needs: there is nowhere else to read it. */
  isWhole?: boolean
}

export type RowFactsProps = {
  /** What somebody wrote may fill lines: the facts go on where its last one ends. */
  lead?: ReactNode
  children: ReactNode
}

export type DataRowMetaProps = DataRowPartProps & {
  /** The first thing to go when the list is narrow. */
  isOptional?: boolean
}

export type DataRowChevronProps = {
  isOpen: boolean
}

export type DataGroupHeaderProps = {
  label: ReactNode
  count?: number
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

export type LoadMoreProps = {
  more: ListMore
  isFailed?: boolean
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
  /** `auto` is two lines however wide the list is, like the rows that have it. */
  density?: RowDensity
  /** The rows start with a ring, an avatar or an icon. */
  hasLead?: boolean
  /** As on the `DataList` it stands in for. */
  isInset?: boolean
  className?: string
}
