import type { AlertFiringsFilter } from '@/integrations/alerts-api'
import type { Organization } from '@/integrations/studio-api'
import { slugOf } from '@/shared/github-url'
import { ORGANIZATION_SCOPE_PREFIX, PROJECT_SCOPE_PREFIX } from './constants'
import type {
  ConnectedPlaces,
  ConsoleScope,
  ProjectsRead,
  ScopedProject,
  ScopedSubject,
  ScopeReach,
} from './types'

export const UNSCOPED: ConsoleScope = {
  value: null,
  organization: null,
  picked: null,
  repository: null,
  projectIds: undefined,
  isGone: false,
  label: 'All repositories',
}

/** GitHub treats two spellings of a login or a repository as one. */
function isSameName(a: string | null | undefined, b: string | null | undefined): boolean {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase()
}

export function repositoryName(slug: string): string {
  return slug.split('/')[1] ?? slug
}

function repositoryOwner(slug: string | null | undefined): string | null {
  return slug?.split('/')[0] || null
}

export function projectScopeValue(projectId: string): string {
  return `${PROJECT_SCOPE_PREFIX}${projectId}`
}

/** A repository says who owns it; a project says so only once it is linked, so it is never outside. */
export function isOutsideOrganization(value: string, organization: string): boolean {
  return (
    !value.startsWith(PROJECT_SCOPE_PREFIX) && !isSameName(repositoryOwner(value), organization)
  )
}

/** A repository says whose it is, and another organization picked beside it says nothing more. */
function pickedOver(repository: string | null, organization: string | null): string | null {
  return !repository || isSameName(repositoryOwner(repository), organization) ? organization : null
}

/**
 * A repository scope reads every project linked to it, an organization's every project linked to one
 * of its repositories, and a project scope that one project. `known` is undefined until the projects
 * were read.
 */
export function resolveScope(
  value: string | null,
  known: ScopedProject[] | undefined,
  organization: string | null = null,
): ConsoleScope {
  const projects = known ?? []
  if (!value) return organization ? organizationScope(organization, projects) : UNSCOPED
  if (value.startsWith(PROJECT_SCOPE_PREFIX)) {
    const projectId = value.slice(PROJECT_SCOPE_PREFIX.length)
    const project = projects.find((candidate) => candidate.id === projectId)
    const repository = project?.repository ?? null
    return {
      value,
      organization: null,
      picked: pickedOver(repository, organization),
      repository,
      projectIds: [projectId],
      isGone: known !== undefined && !project,
      label: project?.name ?? `Project ${projectId}`,
    }
  }
  return {
    value,
    organization: null,
    picked: pickedOver(value, organization),
    repository: value,
    projectIds: projects
      .filter((project) => isSameName(project.repository, value))
      .map((project) => project.id),
    isGone: false,
    label: repositoryName(value),
  }
}

function organizationScope(organization: string, projects: ScopedProject[]): ConsoleScope {
  return {
    value: `${ORGANIZATION_SCOPE_PREFIX}${organization}`,
    organization,
    picked: organization,
    repository: null,
    projectIds: projects
      .filter((project) => isSameName(repositoryOwner(project.repository), organization))
      .map((project) => project.id),
    isGone: false,
    label: organization,
  }
}

/** Whose repositories the console is looking at, when that is one organization's. */
export function organizationOf({ organization, repository }: ConsoleScope): string | null {
  return organization ?? repositoryOwner(repository)
}

/** The same, and for a project without a repository the organization picked beside it. */
export function ownerInView(scope: ConsoleScope): string | null {
  return organizationOf(scope) ?? scope.picked
}

/**
 * The organization in view, when the viewer is not in it. Studio shows its rules, destinations,
 * repositories, notes and shared queries to its members alone, so for others none says nothing.
 */
export function foreignOwnerIn(
  scope: ConsoleScope,
  organizations: ConnectedPlaces['organizations'],
): string | null | undefined {
  const owner = ownerInView(scope)
  if (!owner) return null
  if (!organizations) return undefined
  const isOwn = organizations.some(({ login }) => isSameName(login, owner))
  return isOwn ? null : owner
}

/** Whose something new is at first: the organization in view, or the first there is. */
export function startingOrganization<Candidate extends Pick<Organization, 'login'>>(
  scope: ConsoleScope,
  organizations: Candidate[],
): Candidate | undefined {
  const owner = ownerInView(scope)
  return owner ? organizations.find(({ login }) => isSameName(login, owner)) : organizations[0]
}

export function scopeReachOf({ projectIds }: ConsoleScope, projects: ProjectsRead): ScopeReach {
  if (!projectIds) return 'ready'
  if (projects.data) {
    return projects.data.some(({ id }) => projectIds.includes(id)) ? 'ready' : 'none'
  }
  // One project can be read before anybody knows its name.
  if (projectIds.length > 0) return 'ready'
  return projects.isError ? 'failed' : 'resolving'
}

/**
 * The address names a repository or an organization that is not connected here: renamed, removed or
 * mistyped. One that was not synced yet can have reviews all the same, so ask only where nothing was
 * found in it.
 */
export function isUnknownScope(
  { organization, repository, projectIds }: ConsoleScope,
  { repositories, organizations }: ConnectedPlaces,
): boolean {
  if (!repositories || !organizations || projectIds?.length) return false
  if (repository) {
    return !repositories.some((one) => isSameName(slugOf(one), repository))
  }
  return !!organization && !organizations.some(({ login }) => isSameName(login, organization))
}

export function isInScope(scope: ConsoleScope, subject: ScopedSubject): boolean {
  if (!scope.value) return true
  if (subject.alert) return isAlertInScope(scope, subject.alert)
  if (subject.organization) return isOwnerInScope(scope, subject.organization)
  if (subject.projectId && scope.projectIds?.includes(subject.projectId)) return true
  if (scope.organization) return isSameName(repositoryOwner(subject.repository), scope.organization)
  return isSameName(subject.repository, scope.repository)
}

function isAlertInScope(scope: ConsoleScope, alert: NonNullable<ScopedSubject['alert']>): boolean {
  if (scope.organization || alert.projectIds.length === 0) {
    return isOwnerInScope(scope, alert.organization)
  }
  if (scope.picked && !isSameName(alert.organization, scope.picked)) return false
  return alert.projectIds.some((id) => scope.projectIds?.includes(id))
}

/** What is a whole organization's counts in each of its repositories and projects. */
function isOwnerInScope(scope: ConsoleScope, organization: string): boolean {
  if (scope.isGone) return false
  const owner = ownerInView(scope)
  return !owner || isSameName(owner, organization)
}

/** What studio is asked for: an alert is its rule's organization's, and about one repository or project. */
export function firingsIn({
  organization,
  picked,
  repository,
  projectIds,
}: ConsoleScope): AlertFiringsFilter {
  if (organization) return { organization }
  return { organization: picked ?? undefined, repository: repository ?? undefined, projectIds }
}
