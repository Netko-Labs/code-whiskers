import type { AlertRule } from '@/integrations/alerts-api'
import type { WhiskersProject, WhiskersProjectEnvironments } from '@/integrations/whiskers'
import { formatNames } from '@/shared/format-names'
import { subjectOf } from '../rule-copy'
import { isWatching } from '../rule-names'
import type { EnvironmentWatch, RuleChange } from './types'

/** What each project a rule watches has reported; null unless that is known of all of them. */
function reportsTo(
  watch: EnvironmentWatch,
  projects: WhiskersProject[],
  reports: Map<string, WhiskersProjectEnvironments>,
): WhiskersProjectEnvironments[] | null {
  const watched = projects.filter((project) => isWatching(watch, project))
  const known = watched.flatMap(({ id }) => reports.get(id) ?? [])
  const isKnown = watched.length >= watch.projectIds.length && known.length === watched.length
  return isKnown ? known : null
}

/**
 * Said of a rule that waits for an environment nothing it watches has reported, once that is known
 * and an app has reported from somewhere: the console's own test event is no word from one.
 */
export function environmentNote(
  watch: EnvironmentWatch,
  projects: WhiskersProject[],
  reports: Map<string, WhiskersProjectEnvironments>,
): string | null {
  const { environment } = watch
  if (!environment || subjectOf(watch.triggers) === 'review') return null
  const known = reportsTo(watch, projects, reports)
  if (!known || known.some(({ environments }) => environments.includes(environment))) return null
  const names = [...new Set(known.flatMap(({ appEnvironments }) => appEnvironments))].sort()
  const hasUnnamed = known.some((report) => report.hasUnnamed)
  if (names.length === 0) {
    return hasUnnamed
      ? `No stored event came from ${environment}: none names an environment.`
      : null
  }
  const note = `No stored event came from ${environment}, only from ${formatNames(names)}.`
  return hasUnnamed ? `${note} Some name no environment.` : note
}

/**
 * The rules an error leaves quiet by where it came from: every one that watches the project, or none
 * as soon as one of them looks there, or looks where the project has reported from before.
 */
export function quietRules(
  project: Pick<WhiskersProject, 'id' | 'repository'>,
  environment: string | null,
  rules: AlertRule[],
  reported: string[],
): AlertRule[] {
  const heard = [environment, ...reported]
  const watching = rules.filter(
    (rule) =>
      rule.state !== 'muted' && subjectOf(rule.triggers) !== 'review' && isWatching(rule, project),
  )
  const isQuiet = (rule: AlertRule) => rule.environment && !heard.includes(rule.environment)
  return watching.every(isQuiet) ? watching : []
}

const environmentsOf = (rules: AlertRule[]): string[] => [
  ...new Set(rules.flatMap(({ environment }) => environment ?? [])),
]

export function quietSentence(rules: AlertRule[]): string {
  const names = formatNames(environmentsOf(rules))
  return rules.length === 1
    ? `The alert rule watches ${names}, so it stays quiet about this one.`
    : `The alert rules watch ${names}, so they stay quiet about this one.`
}

/**
 * What one press may change: the rules made for the project alone, where they agree on what to watch.
 * One that others share goes on as it is, and is changed on its own page.
 */
export function ownRules(rules: AlertRule[]): AlertRule[] {
  const own = rules.filter(({ projectIds }) => projectIds.length === 1)
  return environmentsOf(own).length === 1 ? own : []
}

/** A name that ends in the environment would go on naming it. */
export function anyEnvironment({
  name,
  environment,
}: Pick<AlertRule, 'name' | 'environment'>): RuleChange {
  const end = [` in ${environment}`, `, ${environment}`].find((words) => name.endsWith(words))
  const rest = end && name.slice(0, -end.length)
  return rest
    ? { next: { environment: null, name: rest }, before: { environment, name } }
    : { next: { environment: null }, before: { environment } }
}
