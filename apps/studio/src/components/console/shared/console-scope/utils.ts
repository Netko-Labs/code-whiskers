import type { WhiskersProject } from '@/integrations/whiskers'
import { slugOf } from '@/shared/github-url'
import { ORGANIZATION_SCOPE_PREFIX, PROJECT_SCOPE_PREFIX } from './constants'
import type {
  ConnectedPlaces,
  ConsoleScope,
  ProjectsRead,
  ScopedSubject,
  ScopeReach,
} from './types'

export const UNSCOPED: ConsoleScope = {
  value: null,
  organization: null,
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

/**
 * A repository scope reads every project linked to it, an organization's every project linked to one
 * of its repositories, and a project scope that one project. `known` is undefined until the projects
 * were read.
 */
export function resolveScope(
  value: string | null,
  known: WhiskersProject[] | undefined,
  organization: string | null = null,
): ConsoleScope {
  const projects = known ?? []
  if (!value) return organization ? organizationScope(organization, projects) : UNSCOPED
  if (value.startsWith(PROJECT_SCOPE_PREFIX)) {
    const projectId = value.slice(PROJECT_SCOPE_PREFIX.length)
    const project = projects.find((candidate) => candidate.id === projectId)
    return {
      value,
      organization: null,
      repository: project?.repository ?? null,
      projectIds: [projectId],
      isGone: known !== undefined && !project,
      label: project?.name ?? `Project ${projectId}`,
    }
  }
  return {
    value,
    organization: null,
    repository: value,
    projectIds: projects
      .filter((project) => isSameName(project.repository, value))
      .map((project) => project.id),
    isGone: false,
    label: repositoryName(value),
  }
}

function organizationScope(organization: string, projects: WhiskersProject[]): ConsoleScope {
  return {
    value: `${ORGANIZATION_SCOPE_PREFIX}${organization}`,
    organization,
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
  if (subject.projectId && scope.projectIds?.includes(subject.projectId)) return true
  if (scope.organization) return isSameName(repositoryOwner(subject.repository), scope.organization)
  return isSameName(subject.repository, scope.repository)
}

function isAlertInScope(scope: ConsoleScope, alert: NonNullable<ScopedSubject['alert']>): boolean {
  if (scope.organization) return isSameName(alert.organization, scope.organization)
  if (alert.projectIds.length > 0) {
    return alert.projectIds.some((id) => scope.projectIds?.includes(id))
  }
  if (scope.isGone) return false
  const owner = organizationOf(scope)
  return !owner || isSameName(owner, alert.organization)
}
