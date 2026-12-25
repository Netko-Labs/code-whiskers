import type { AlertRule } from '@/integrations/alerts-api'
import { conditionText } from '../../../alerts/shared/rule-copy'
import type { ConsoleItem } from '../../console-model'

/** What the rule waits for, in the words the alerts list uses, to follow what it is. */
export const alertCondition = (rule: AlertRule): string => `when ${conditionText(rule)}`

/** A rule waits while it fires, until it calms down or someone mutes it. */
export function alertToConsoleItem(rule: AlertRule): ConsoleItem {
  return {
    id: `alert:${rule.id}`,
    handle: 'alert',
    kind: 'alert',
    triage: null,
    at: rule.lastFiredAt ?? rule.lastEvaluatedAt ?? rule.createdAt,
    title: rule.name,
    repository: null,
    projectId: rule.projectIds[0],
    scopeLabel: rule.organization,
    isWaiting: rule.state === 'firing',
    alert: rule,
  }
}
