import type { ReactNode } from 'react'

export type LeaveGuardProps = {
  isDirty: boolean
  /** What stays as it was, or was never made. */
  children: ReactNode
}

export type LeaveQuestion = {
  isAsked: boolean
  stay: () => void
  leave: () => void
}

export type LeaveStore = {
  /** The forms that hold something, in the order they came to. */
  unsaved: string[]
  add: (id: string) => () => void
  isAsking: (id: string) => boolean
}
