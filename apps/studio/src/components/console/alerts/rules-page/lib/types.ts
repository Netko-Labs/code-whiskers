import type { AlertRule } from '@/integrations/alerts-api'
import type { RuleTemplate, SentenceNames } from '../../shared/rule-copy'

export type RuleEntry = {
  rule: AlertRule
  names: SentenceNames
}

export type RuleListModel = {
  /** Loudest first when the page opens or an alert goes out; see `byUrgency`. */
  entries: RuleEntry[]
  /** Undefined while unknown: "nowhere to go" is only said when it is true. */
  hasDestination: boolean | undefined
  /** Whiskers answered. It is what checks the rules, and what names their projects. */
  isWorkerReached: boolean
  hasInstallation: boolean
  /** Rules of two organizations read alike without their owner. */
  isOwnerShown: boolean
  isLoading: boolean
  isError: boolean
  retry: () => void
  retryNames: () => void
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
