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
