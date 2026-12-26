import type { Organization, Repository } from '@/integrations/studio-api'
import type { ProjectScope, WhiskersProject } from '@/integrations/whiskers'

export type ConsoleScope = {
  /** What narrows the lists; null while they show everything. */
  value: string | null
  /** The login picked at the top of the sidebar, while nothing narrower is on. */
  organization: string | null
  /** The same login whatever is on, unless that is another organization's. */
  picked: string | null
  repository: string | null
  projectIds: ProjectScope
  /** The project in the address was deleted, so nothing is in it. False until the projects are read. */
  isGone: boolean
  label: string
}

/**
 * A repository and an organization read the projects linked to them, so what they cover is only
 * known once those are: `resolving` until then, `failed` when they could not be read, `none` when no
 * project is left, because none is linked or the one in the address was deleted.
 */
export type ScopeReach = 'resolving' | 'failed' | 'none' | 'ready'

export type ScopeReachState = {
  scope: ConsoleScope
  reach: ScopeReach
  retry: () => void
}

/** What GitHub connected, as far as it could be read. */
export type ConnectedPlaces = {
  repositories: Pick<Repository, 'owner' | 'name'>[] | undefined
  organizations: Pick<Organization, 'login'>[] | undefined
}

/** What a scope asks of a project: whose it is, by its repository. */
export type ScopedProject = Pick<WhiskersProject, 'id' | 'name' | 'repository'>

/** The projects, as far as they could be read. */
export type ProjectsRead = {
  data: WhiskersProject[] | undefined
  isError: boolean
}

export type ScopedSubject = {
  repository?: string | null
  projectId?: string | null
  /** The login of whose it is as a whole: an account, a destination, what its people share. */
  organization?: string
  /** An alert rule watches the projects it names, or all of its organization's when it names none. */
  alert?: { projectIds: string[]; organization: string }
}
