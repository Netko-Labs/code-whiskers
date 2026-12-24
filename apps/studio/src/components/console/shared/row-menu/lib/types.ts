import type {
  DropdownMenuContent,
  DropdownMenuItem,
} from '@code-whiskers/ui/components/dropdown-menu'
import type { ComponentProps, ReactNode } from 'react'

export type RowMenuProps = {
  /** The row it belongs to, as a screen reader names it: "Actions for Laptop". */
  name: string
  describedBy?: string
  /** Takes the focus as it appears: what stood in its place had it. */
  hasFocus?: boolean
  finalFocus?: ComponentProps<typeof DropdownMenuContent>['finalFocus']
  children: ReactNode
}

export type RowMenuDeleteProps = Pick<
  ComponentProps<typeof DropdownMenuItem>,
  'disabled' | 'onClick' | 'children'
>
