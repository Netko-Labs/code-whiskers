import type { AlertRule } from '@/integrations/alerts-api'
import type { RuleWatch } from '../rule-names'

/** What decides which events a rule looks at. */
export type EnvironmentWatch = RuleWatch & Pick<AlertRule, 'triggers' | 'environment'>

export type QuietRules = {
  sentence: string
  /** Undefined where the project has no rule of its own to change. */
  watchAny?: () => void
}

type Watched = Partial<Pick<AlertRule, 'name' | 'environment'>>

/** What a press makes of a rule, and what takes it back. */
export type RuleChange = {
  next: Watched
  before: Watched
}
