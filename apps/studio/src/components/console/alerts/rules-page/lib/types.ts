import type { AlertRule } from '@/integrations/alerts-api'
import type { ConsoleScope } from '../../../shared/console-scope'
import type { RuleTemplate, SentenceNames } from '../../shared/rule-copy'

type RuleEntry = {
  rule: AlertRule
  names: SentenceNames
  /** That nothing it watches has reported the environment it waits for. */
  environmentNote?: string | null
}

export type RuleListModel = {
  scope: ConsoleScope
  isForeign: boolean
  isOwnerReadFailed: boolean
  /** Those that watch the scope, loudest first when the page opens or an alert goes out; `byUrgency`. */
  entries: RuleEntry[]
  /** Undefined while unknown: "nowhere to go" is only said when it is true. */
  hasDestination: boolean | undefined
  /** Whiskers answered. It is what checks the rules, and what names their projects. */
  isWorkerReached: boolean
  hasInstallation: boolean
  /** There is no rule anywhere. */
  isFirstRun: boolean
  /** Rules of two organizations read alike without their owner. */
  isOwnerShown: boolean
  isLoading: boolean
  /** What is missing to say which rules there are; null when nothing is. */
  failed: 'Rules' | 'Projects' | null
  retry: () => void
}

export type RulesNoticeProps = {
  model: RuleListModel
}

export type RuleRowProps = {
  entry: RuleEntry
  isOwnerShown: boolean
  onMutedChange: (isMuted: boolean) => void
}

export type RuleTemplateRowProps = {
  template: RuleTemplate
}
