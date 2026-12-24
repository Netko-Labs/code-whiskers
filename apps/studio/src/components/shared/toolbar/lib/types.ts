import type { Icon } from '@tabler/icons-react'
import type { ReactNode } from 'react'

export type ToolbarProps = {
  children: ReactNode
  className?: string
}

export type ToolbarSearchProps = {
  value: string
  onValueChange: (value: string) => void
  /** Applies what waits for Enter. Given only while something does: the field then has the key to press. */
  onEnter?: () => void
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

export type FilterOptionProps = Pick<MenuOption, 'label' | 'count'>

export type FilterTriggerProps = {
  label: string
  icon: Icon
  /** What is chosen, in words. */
  chosen: string[]
  className?: string
}

export type FacetMenuProps = {
  /** What is being chosen, e.g. "Service": the trigger says it until something is. */
  label: string
  /** The choice that lifts the filter, e.g. "All services". */
  allLabel: string
  icon: Icon
  value: string | undefined
  options: MenuOption[]
  onChange: (value: string | undefined) => void
  /** Why the list is short, when it is: nothing reported, or it could not be read. */
  note?: string
  className?: string
}

export type FilterToggleProps = {
  label: string
  icon: Icon
  isOn: boolean
  onToggle: () => void
  /** How much it would leave. */
  count?: number
  title?: string
}

export type ClearFiltersProps = {
  /** The page's filters hide something, typed words included. */
  isShown: boolean
  onClear: () => void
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
