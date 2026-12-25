import type { Integration } from '@/integrations/studio-api'
import type { WhiskersProject } from '@/integrations/whiskers'
import type { SentenceNames } from '../rule-copy'
import type { RuleReferences, RuleWatch } from './types'

/** A project without a repository belongs to nobody, and every organization may watch it. */
export function isProjectOf(
  login: string | undefined,
  { repository }: Pick<WhiskersProject, 'repository'>,
): boolean {
  return !repository || repository.split('/')[0]?.toLowerCase() === login?.toLowerCase()
}

/** A rule watches the projects it names, or every one its organization may. */
export function isWatching(
  { projectIds, organization }: RuleWatch,
  project: Pick<WhiskersProject, 'id' | 'repository'>,
): boolean {
  return projectIds.length > 0
    ? projectIds.includes(project.id)
    : isProjectOf(organization, project)
}

/** One order wherever destinations are read out or picked, whatever order they were added in. */
export function byName(a: Pick<Integration, 'name'>, b: Pick<Integration, 'name'>): number {
  return a.name.localeCompare(b.name)
}

/** Where a rule delivers today: every destination on its installation, or the ones it names. */
export function ruleDestinations(rule: RuleReferences, destinations: Integration[]): Integration[] {
  return destinations
    .filter(
      (destination) =>
        destination.installationId === rule.installationId &&
        (rule.notifyAll || rule.destinationIds.includes(destination.id)),
    )
    .sort(byName)
}

/** A list that did not load is counted from the rule itself: unknown is not "nobody". */
export function namesOf(
  rule: RuleReferences,
  projects: WhiskersProject[] | undefined,
  destinations: Integration[] | undefined,
): SentenceNames {
  return {
    projects: rule.projectIds.map(
      (id) => projects?.find((project) => project.id === id)?.name ?? `project ${id}`,
    ),
    destinations: destinations
      ? ruleDestinations(rule, destinations).map((destination) => destination.name)
      : (rule.destinationCount ?? rule.destinationIds.length),
  }
}
