import type { ReactNode } from 'react'
import type { SectionRowLink } from '../../console-model'

/** How much each source holds; `undefined` until it answers, which is not the same as none. */
export type SetupSources = {
  organizations?: number
  repositories?: number
  /** Rows per table on the worker. */
  stores?: { table: string; rows: number }[]
  destinations?: number
  rules?: number
  notes?: number
  installUrl?: string
}

export type SetupStep = {
  step: string
  /** Its source answered; an unknown step is neither done nor to do. */
  isKnown: boolean
  isDone: boolean
  how: string
  /** The button's words, the same ones the page it opens uses. */
  action: string
  link: SectionRowLink | null
}

export type SetupChipProps = {
  className?: string
}

export type SetupLinkProps = {
  link: SectionRowLink | null
  title?: string
  className?: string
  children: ReactNode
}

export type SetupStepLinkProps = {
  step: SetupStep
}

export type SetupDismissal = {
  isDismissed: boolean
  dismiss: () => void
}

export type SetupProgress = {
  done: number
  total: number
  percent: number
  /** The next few that are known to be open. */
  next: SetupStep[]
  isKnown: boolean
}
