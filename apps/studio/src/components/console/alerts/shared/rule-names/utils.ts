import type { Integration } from '@/integrations/studio-api'
import type { WhiskersProject } from '@/integrations/whiskers'
import type { SentenceNames } from '../rule-copy'
import type { NamesRead, RuleReferences } from './types'

/**
 * Waiting for a first answer, good or bad. Mounting a page that reads the same list tries a failed
 * read again and turns it pending: a page that waited for that would take itself down, for ever.
 */
export function isUnanswered({ isPending, errorUpdateCount }: NamesRead): boolean {
  return isPending && errorUpdateCount === 0
}

/** A project without a repository belongs to nobody, and every organization may watch it. */
export function isProjectOf(
  login: string | undefined,
  { repository }: Pick<WhiskersProject, 'repository'>,
): boolean {
  return !repository || repository.split('/')[0]?.toLowerCase() === login?.toLowerCase()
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
