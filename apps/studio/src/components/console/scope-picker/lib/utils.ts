import type { WhiskersProject } from '@/integrations/whiskers'
import { type ConsoleScope, projectScopeValue, repositoryName } from '../../shared/console-scope'
import type { ScopeChoice, ScopeChoices, ScopeCount } from './types'

const byNeed = (a: ScopeChoice, b: ScopeChoice) =>
  (b.count ?? 0) - (a.count ?? 0) || a.label.localeCompare(b.label)

/** One line per repository, however it is spelled; its owner only while there is another one. */
export function repositoryChoices(
  slugs: string[],
  countIn: (slug: string) => ScopeCount,
): ScopeChoice[] {
  const spelled = new Map<string, string>()
  for (const slug of slugs) {
    if (!spelled.has(slug.toLowerCase())) spelled.set(slug.toLowerCase(), slug)
  }
  const ownerOf = (slug: string) => slug.slice(0, slug.indexOf('/'))
  const owners = new Set([...spelled.keys()].map(ownerOf))
  return [...spelled.values()]
    .map((slug) => ({
      value: slug,
      kind: 'repository' as const,
      label: repositoryName(slug),
      owner: owners.size > 1 ? ownerOf(slug) : undefined,
      ...countIn(slug),
    }))
    .sort(byNeed)
}

export function projectChoices(
  projects: Pick<WhiskersProject, 'id' | 'name'>[],
  countIn: (projectId: string) => ScopeCount,
): ScopeChoice[] {
  return projects
    .map(({ id, name }) => ({
      value: projectScopeValue(id),
      kind: 'project' as const,
      label: name,
      ...countIn(id),
    }))
    .sort(byNeed)
}

/** The widest choice: everything, or everything of the organization the sidebar has picked. */
export function everythingIn({ organization }: ConsoleScope, count: ScopeCount): ScopeChoice {
  return {
    value: null,
    kind: 'all',
    label: organization ? `All of ${organization}` : 'All repos',
    ...count,
  }
}

/** What the trigger names: also a scope the list does not offer, such as a linked project. */
export function currentChoice(
  { value, organization, repository, label }: ConsoleScope,
  choices: ScopeChoice[],
  all: ScopeChoice,
): ScopeChoice {
  if (!value || organization) return all
  const offered = choices.find((choice) => choice.value?.toLowerCase() === value.toLowerCase())
  const kind = repository === value ? 'repository' : 'project'
  return offered ?? { value, label, kind, count: null }
}

/** A read that failed after it once answered still has its rows, and those are worth showing. */
export function stateOf(reads: { data: unknown; isError: boolean }[]): ScopeChoices['state'] {
  const missing = reads.filter(({ data }) => data === undefined)
  if (missing.length === 0) return 'ready'
  return missing.some(({ isError }) => isError) ? 'failed' : 'loading'
}
