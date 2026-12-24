import type { AlertRule } from '@/integrations/alerts-api'
import { formatAge, formatAgo } from '@/shared/format-date'
import { conditionText } from '../../../alerts/shared/rule-copy'
import type { ConsoleItem } from '../../console-model'

/** What the rule waits for, in the words the alerts list uses. */
export function alertCondition(rule: AlertRule): string {
  return `When ${conditionText(rule)}`
}

/** A firing rule is an inbox item until it calms down or someone mutes it. */
export function alertToConsoleItem(rule: AlertRule): ConsoleItem {
  const at = rule.lastFiredAt ?? rule.lastEvaluatedAt ?? rule.createdAt
  const condition = alertCondition(rule)
  return {
    id: `alert:${rule.id}`,
    handle: 'alert',
    triage: null,
    sourceId: rule.id,
    at,
    kind: 'alert',
    repository: null,
    projectId: rule.projectIds[0],
    scopeLabel: rule.organization,
    label: 'Alert firing',
    severity: 'critical',
    age: formatAge(at),
    title: rule.name,
    subtitle: condition,
    meta: `fired ${formatAgo(at)}`,
    badge: 'FIRING',
    badge2: '',
    confidence: 'alert rule',
    read: `${condition}. That was so at the last check.`,
    alert: rule,
  }
}
