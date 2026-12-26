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
  className?: string
}

type FilterChipItem = {
  key: string
  label: string
  value: string
  onRemove: () => void
}

export type FilterChipsProps = {
  chips: FilterChipItem[]
}

export type FilterChipProps = Omit<FilterChipItem, 'key'>

export type MenuOption<Value extends string = string> = {
  value: Value
  label: string
  title?: string
  count?: number
}

export type FilterOptionProps = Pick<MenuOption, 'label' | 'title' | 'count'>

export type FilterTriggerProps = {
  label: string
  icon: Icon
  /** What is chosen, in words. */
  chosen: string[]
  title?: string
  isOnly?: boolean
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
}

export type FilterToggleProps = {
  label: string
  icon: Icon
  isOn: boolean
  onToggle: () => void
  /** How much it would leave. */
  count?: number
  title?: string
  /** The one filter of its list, with an icon that says enough: a narrow toolbar ends its first line with that. */
  isOnly?: boolean
}

export type ClearButtonProps = {
  onClear: () => void
}

export type ClearFiltersProps = ClearButtonProps & {
  /** The page's filters hide something, typed words included. */
  isShown: boolean
}

export type FilterMenuProps = {
  label: string
  icon?: Icon
  options: MenuOption[]
  selected: string[]
  onToggle: (value: string) => void
  /** The one filter of a list that has tabs: a narrow toolbar ends their line with it. */
  isOnly?: boolean
}

export type SortMenuProps<Value extends string> = {
  value: Value
  options: MenuOption<Value>[]
  onValueChange: (value: Value) => void
  /** Keeps its words at any width: a narrow toolbar has nothing else to put beside the range. */
  isSpelledOut?: boolean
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
