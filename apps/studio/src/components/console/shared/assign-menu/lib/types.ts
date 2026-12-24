import type { ReactElement, ReactNode } from 'react'
import type { Member } from '@/integrations/studio-api'

export type AssignMenuProps = {
  assigneeUserId: string | null
  isDisabled?: boolean
  /** Defaults to whether someone has it; a selection can hold assigned issues without sharing one. */
  canUnassign?: boolean
  onAssign: (member: Member | null) => void
  isOpen?: boolean
  onOpenChange?: (isOpen: boolean) => void
  align?: 'start' | 'end'
  /** Without children of its own it shows the assignee, or "Assign". */
  trigger?: ReactElement<{ children?: ReactNode }>
}

export type AssignChoices = {
  people: Member[]
  viewerId: string | undefined
  state: 'ready' | 'loading' | 'failed' | 'empty'
  retry: () => void
}
