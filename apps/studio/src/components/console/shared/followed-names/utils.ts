import { PROJECT_SCOPE_PREFIX, repositoryName } from '../console-scope'
import type { KnownNames, NamedPlace, NamedPlaces, PickedPlaces } from './types'

/** GitHub treats two spellings of a name as one. */
const keyOf = (name: string | undefined): string => name?.toLowerCase() ?? ''

export function rememberNames(known: KnownNames, now: NamedPlaces): void {
  for (const { id, name } of now.repositories) known.repositories.set(keyOf(name), id)
  for (const { id, name } of now.organizations) known.organizations.set(keyOf(name), id)
}

/** Whether this tab has read what is picked, or was opened on a name that is nobody's. */
export function isRemembered({ scope, org }: PickedPlaces, known: KnownNames): boolean {
  return scope ? known.repositories.has(keyOf(scope)) : known.organizations.has(keyOf(org))
}

/** None for a name somebody else took over: it leads to them on GitHub too. */
function newNameOf(
  name: string | undefined,
  known: Map<string, number>,
  now: NamedPlace[],
): string | undefined {
  if (now.some((place) => keyOf(place.name) === keyOf(name))) return undefined
  const id = known.get(keyOf(name))
  return now.find((place) => place.id === id)?.name
}

/**
 * What the address says once GitHub renamed what it names, or null while it did not. An organization
 * picked beside a repository becomes the one that has it now.
 */
export function followNames(
  picked: PickedPlaces,
  known: KnownNames,
  now: NamedPlaces,
): PickedPlaces | null {
  const { scope, org } = picked
  const repository = newNameOf(scope, known.repositories, now.repositories)
  if (repository) return { scope: repository, org: org && repository.split('/')[0] }
  const login = newNameOf(org, known.organizations, now.organizations)
  if (!login) return null
  const isRepository = !!scope && !scope.startsWith(PROJECT_SCOPE_PREFIX)
  return { org: login, scope: isRepository ? `${login}/${repositoryName(scope)}` : scope }
}
