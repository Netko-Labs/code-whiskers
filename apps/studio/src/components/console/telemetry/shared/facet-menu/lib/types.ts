import type { Icon } from '@tabler/icons-react'
import type { MenuOption } from '@/components/shared/toolbar'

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
