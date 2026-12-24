import type { ProjectScope, WhiskersProject } from '@/integrations/whiskers'

export type ConsoleScope = {
  value: string | null
  repository: string | null
  projectIds: ProjectScope
  label: string
}

/**
 * A repository reads the projects linked to it, so what it covers is only known once those are:
 * `resolving` until then, `failed` when they could not be read, `none` when no project is left,
 * because none is linked or the one in the address was deleted.
 */
export type ScopeReach = 'resolving' | 'failed' | 'none' | 'ready'

export type ScopeReachState = {
  scope: ConsoleScope
  reach: ScopeReach
  retry: () => void
}

/** The projects, as far as they could be read. */
export type ProjectsRead = {
  data: WhiskersProject[] | undefined
  isError: boolean
}

export type ScopedSubject = {
  repository?: string | null
  projectId?: string | null
  /** An alert rule watches the projects it names, or all of its organization's when it names none. */
  alert?: { projectIds: string[]; organization: string }
}
