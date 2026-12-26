import type { ReactNode } from 'react'
import type { AlertRule } from '@/integrations/alerts-api'
import type { Member, TriageDecision, TriageItemRef } from '@/integrations/studio-api'
import type { WhiskersLogPattern } from '@/integrations/whiskers'
import type { ConsoleItem } from '../../../shared/console-model'
import type { TriageEntry } from './list'

export type TriageDetailProps = {
  entry: TriageEntry
}

/** What is decided, whatever it is about. */
export type Decision = Omit<TriageDecision, keyof TriageItemRef>

export type DecisionSubject = Pick<ConsoleItem, 'handle'> & {
  target: TriageItemRef
  reselect?: () => void
}

/** What the inbox can do to a review or a log pattern; issues and alerts bring their own actions. */
export type Decisions = {
  done: () => void
  /** Out of the done or snoozed ones; it waits again if there is still something to do. */
  putBack: () => void
  snooze: (ms: number) => void
  assignTo: (member: Member | null) => void
}

export type DetailMenu = 'assign' | 'snooze'

export type DecisionDetailProps = TriageDetailProps & {
  /** What its decisions and comments are kept under. */
  target: TriageItemRef
}

export type DecisionButtonsProps = DecisionDetailProps & {
  /** Nobody knows yet whether the reader may decide: the buttons are there, and nothing works. */
  isPending: boolean
}

export type DetailKeysProps = TriageDetailProps &
  Pick<DecisionButtonsProps, 'isPending'> & {
    actions: Decisions
  }

export type PaneHeaderProps = TriageDetailProps & {
  description?: ReactNode
  /** Where it is from, before the way to its own page. */
  meta: ReactNode
  actions: ReactNode
}

export type ItemFactsProps = {
  item: ConsoleItem
}

export type AlertDetailProps = TriageDetailProps & {
  rule: AlertRule
}

export type LogDetailProps = {
  pattern: WhiskersLogPattern
}

export type LogHoursProps = {
  values: number[]
}

export type HourColumn = {
  count: number
  /** "13 to 14 hours ago: 12 lines" */
  label: string
}
