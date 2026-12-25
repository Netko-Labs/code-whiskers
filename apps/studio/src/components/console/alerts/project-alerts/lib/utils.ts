import type { AlertRule } from '@/integrations/alerts-api'
import type { Integration } from '@/integrations/studio-api'
import { subjectOf } from '../../shared/rule-copy'
import { byName, isProjectOf, ruleDestinations } from '../../shared/rule-names'
import type { WatchedProject } from './types'
import { PROOF_NOTE } from './values'

/** Rules an error of this project can set off, the ones made for it first. */
export function rulesWatching(project: WatchedProject, rules: AlertRule[]): AlertRule[] {
  const isWatching = ({ triggers, projectIds, organization }: AlertRule) =>
    subjectOf(triggers) !== 'review' &&
    (projectIds.length > 0 ? projectIds.includes(project.id) : isProjectOf(organization, project))
  return rules
    .filter(isWatching)
    .sort((a, b) => Number(b.projectIds.length > 0) - Number(a.projectIds.length > 0))
}

/** Everyone some rule tells, each once. A muted rule tells nobody. */
export function toldBy(rules: AlertRule[], destinations: Integration[]): Integration[] {
  const told = rules
    .filter((rule) => rule.state !== 'muted')
    .flatMap((rule) => ruleDestinations(rule, destinations))
  return [...new Set(told)].sort(byName)
}

/** What the section can prove: a test message needs somebody to go to. */
export function proofNote(isTelemetry: boolean, destinations: Integration[] | undefined): string {
  if (isTelemetry) return PROOF_NOTE.telemetry
  return destinations?.length ? PROOF_NOTE.errors : PROOF_NOTE.unheard
}
