import { type ConsoleScope, repositoryName, type ScopeReach } from '../../../shared/console-scope'
import { REPOSITORY_SLUG } from './constants'

/** Whether anything can be read for a scope; which repository a project has takes the projects. */
export function repositoryReach(
  { value, organization, repository }: Pick<ConsoleScope, 'value' | 'organization' | 'repository'>,
  projects: { data: unknown; isError: boolean },
): ScopeReach {
  if (value === null || organization !== null) return 'ready'
  if (repository !== null) return REPOSITORY_SLUG.test(repository) ? 'ready' : 'none'
  if (projects.data) return 'none'
  return projects.isError ? 'failed' : 'resolving'
}

/**
 * What a row calls its repository: nothing once the scope has said it, and with its owner where the
 * list has several, or a fork would read like the original.
 */
export function repositoryLabels(
  { repository }: Pick<ConsoleScope, 'repository'>,
  slugs: string[],
): (slug: string) => string | null {
  if (repository) return () => null
  const owners = new Set(slugs.map((slug) => slug.split('/')[0]?.toLowerCase()))
  return (slug) => (owners.size > 1 ? slug : repositoryName(slug))
}
