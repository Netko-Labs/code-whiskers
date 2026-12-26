import type { AlertRule } from '@/integrations/alerts-api'
import type { Integration, Organization } from '@/integrations/studio-api'
import { type ConsoleScope, isInScope, ownerInView } from '../../../shared/console-scope'
import { ruleDestinations } from '../rule-names'

export const rulesIn = (scope: ConsoleScope, rules: AlertRule[]): AlertRule[] =>
  rules.filter((rule) => isInScope(scope, { alert: rule }))

/** Rows say whose they are where that differs; until the organizations are read the rows tell. */
export function areOwnersShown(
  scope: ConsoleScope,
  organizations: Pick<Organization, 'login'>[] | undefined,
  rows: { organization: string }[],
): boolean {
  const owners = organizations?.map(({ login }) => login) ?? rows.map((row) => row.organization)
  return !ownerInView(scope) && new Set(owners).size > 1
}

/**
 * A destination is its organization's. In one repository or project it is also about who hears of it:
 * one that rules tell only of other places is left out, one that no rule tells yet is not.
 */
export function destinationsIn(
  scope: ConsoleScope,
  destinations: Integration[],
  rules?: AlertRule[],
): Integration[] {
  const owned = destinations.filter(({ organization }) => isInScope(scope, { organization }))
  if (!rules || !scope.value || scope.organization) return owned
  return owned.filter((destination) => {
    const telling = rules.filter((rule) => ruleDestinations(rule, [destination]).length > 0)
    return telling.length === 0 || rulesIn(scope, telling).length > 0
  })
}
