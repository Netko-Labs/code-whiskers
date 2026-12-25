import type { Tone } from '@/components/shared/status'
import type { AlertLastFiring, AlertRule } from '@/integrations/alerts-api'

export type Outcome = {
  text: string
  tone: Tone
}

export type OutcomeCopy = Record<AlertLastFiring['status'], Outcome>

export type RuleOutcomeProps = {
  rule: Pick<AlertRule, 'lastFiredAt' | 'lastFiring'>
  /** Behind other facts on one line: "Armed, delivered 4h ago". */
  isInline?: boolean
  className?: string
}
