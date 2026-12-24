import type { Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'

export type ToolbarProps = {
  children: ReactNode
  className?: string
}

export type ToolbarSearchProps = {
  value: string
  onValueChange: (value: string) => void
  placeholder: string
  /** A single key that focuses the field from anywhere on the page; `null` turns it off. */
  focusKey?: string | null
  className?: string
}

export type FilterChipItem = {
  key: string
  label: string
  value: string
  onRemove: () => void
}

export type FilterChipsProps = {
  chips: FilterChipItem[]
  onClearAll?: () => void
  className?: string
}

export type FilterChipProps = Omit<FilterChipItem, 'key'>

export type MenuOption<Value extends string = string> = {
  value: Value
  label: string
  count?: number
}

export type FilterMenuProps = {
  label: string
  icon?: Icon
  options: MenuOption[]
  selected: string[]
  onToggle: (value: string) => void
  /** What the menu says without options: that they are loading, or did not load. */
  emptyText?: string
  className?: string
}

export type SortMenuProps<Value extends string> = {
  value: Value
  options: MenuOption<Value>[]
  onValueChange: (value: Value) => void
  className?: string
}

export type SegmentValue = string | number

export type SegmentOption<Value extends SegmentValue = string> = {
  value: Value
  label: string
  /** What a short label stands for, on hover. */
  title?: string
  /** How much is behind it. */
  count?: string
}

export type SegmentedProps<Value extends SegmentValue> = {
  label: string
  options: readonly SegmentOption<Value>[]
  /** Undefined while it is not known, which shows none of them as chosen. */
  value: Value | undefined
  onValueChange: (value: Value) => void
  /** The labels are evidence, such as a range. */
  isMono?: boolean
}
