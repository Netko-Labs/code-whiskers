import type { WhiskersProject } from '@/integrations/whiskers'
import { PROJECT_SCOPE_PREFIX } from './constants'
import type { ConsoleScope, ScopedSubject, ScopeReach } from './types'

export const UNSCOPED: ConsoleScope = {
  value: null,
  repository: null,
  projectIds: undefined,
  label: 'All repositories',
}

function sameRepository(a: string | null | undefined, b: string | null | undefined): boolean {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase()
}

export function repositoryName(slug: string): string {
  return slug.split('/')[1] ?? slug
}

export function projectScopeValue(projectId: string): string {
  return `${PROJECT_SCOPE_PREFIX}${projectId}`
}

/** A repository scope reads every project linked to it; a project scope reads that one project. */
export function resolveScope(value: string | null, projects: WhiskersProject[]): ConsoleScope {
  if (!value) return UNSCOPED
  if (value.startsWith(PROJECT_SCOPE_PREFIX)) {
    const projectId = value.slice(PROJECT_SCOPE_PREFIX.length)
    const project = projects.find((candidate) => candidate.id === projectId)
    return {
      value,
      repository: project?.repository ?? null,
      projectIds: [projectId],
      label: project?.name ?? `Project ${projectId}`,
    }
  }
  return {
    value,
    repository: value,
    projectIds: projects
      .filter((project) => sameRepository(project.repository, value))
      .map((project) => project.id),
    label: repositoryName(value),
  }
}

export function scopeReachOf(
  { projectIds }: ConsoleScope,
  projects: { data: WhiskersProject[] | undefined; isError: boolean },
): ScopeReach {
  if (!projectIds) return 'ready'
  if (projects.data) {
    return projects.data.some(({ id }) => projectIds.includes(id)) ? 'ready' : 'none'
  }
  // One project can be read before anybody knows its name.
  if (projectIds.length > 0) return 'ready'
  return projects.isError ? 'failed' : 'resolving'
}

export function isInScope(scope: ConsoleScope, subject: ScopedSubject): boolean {
  if (!scope.value) return true
  if (subject.alert) return isAlertInScope(scope, subject.alert)
  if (subject.projectId && scope.projectIds?.includes(subject.projectId)) return true
  return !!scope.repository && sameRepository(subject.repository, scope.repository)
}

function isAlertInScope(
  { repository, projectIds }: ConsoleScope,
  alert: NonNullable<ScopedSubject['alert']>,
): boolean {
  if (alert.projectIds.length > 0) return alert.projectIds.some((id) => projectIds?.includes(id))
  const owner = repository?.split('/')[0]
  return !owner || owner.toLowerCase() === alert.organization.toLowerCase()
}
