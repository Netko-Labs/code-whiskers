import type { ReactNode } from 'react'
import type { Tone } from '@/components/shared/status'
import type { AlertFiring } from '@/integrations/alerts-api'

export type FiringTarget =
  | { kind: 'issue'; issueId: string }
  | { kind: 'review'; reviewId: string }
  | { kind: 'project'; projectId: string }
  | { kind: 'internal'; href: string }
  | { kind: 'external'; href: string }
  | { kind: 'none' }

export type FiringNote = {
  text: string
  tone: Tone
}

export type FiringListProps = {
  firings: AlertFiring[]
  label?: string
  /** The activity of all rules names each one; a rule's own history does not. */
  isRuleShown?: boolean
  isInset?: boolean
}

export type FiringRowProps = {
  firing: AlertFiring
  isRuleShown: boolean
}

export type FiringSubjectProps = {
  target: FiringTarget
  className?: string
  children: ReactNode
}

export type FiringActionProps = {
  firing: AlertFiring
  isRuleShown: boolean
  className?: string
}

export type FiringResend = {
  /** Its rule still reaches nobody, so sending again would end the same way. */
  hasNobody: boolean
  /** Pressed here and not settled yet. */
  isUnderWay: boolean
  resend: () => void
}
