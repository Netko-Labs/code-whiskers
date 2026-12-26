import { useQuery } from '@tanstack/react-query'
import {
  apiKeysQuery,
  instanceQuery,
  instanceReviewerQuery,
  integrationsQuery,
  organizationsQuery,
  repositoriesQuery,
} from '@/integrations/studio-api'
import {
  whiskersLatestTelemetryQuery,
  whiskersProjectsQuery,
  whiskersServicesQuery,
} from '@/integrations/whiskers'
import { slugOf } from '@/shared/github-url'
import {
  foreignOwnerIn,
  isInScope,
  isUnknownScope,
  useOrganizationScope,
} from '../../../shared/console-scope'
import { useIsRevealed } from '../../../shared/reveal'
import { LAST_DAY } from '../constants'
import type { ConnectionGroup, ConnectionMap } from '../types'
import {
  agentsConnection,
  destinationsConnection,
  entryOf,
  errorsConnection,
  githubConnection,
  telemetryConnection,
} from '../utils'

const isLoading = ({ entries }: ConnectionGroup): boolean =>
  entries.some(({ status }) => status === 'loading')

const asLoading = ({ label, entries }: ConnectionGroup): ConnectionGroup => ({
  label,
  entries: entries.map(({ name }) => ({ name, status: 'loading' })),
})

/** What feeds the organization picked, or all of them, and what they feed. */
export function useConnections(): ConnectionMap {
  const scope = useOrganizationScope()
  const instance = useQuery({ ...instanceQuery(), retry: false })
  const reviewer = useQuery({ ...instanceReviewerQuery(), retry: false })
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const repositories = useQuery({ ...repositoriesQuery(), retry: false })
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  // Nobody knows which projects are an organization's before they were read.
  const enabled = !scope.value || projects.data !== undefined
  const services = useQuery({
    ...whiskersServicesQuery(scope.projectIds, LAST_DAY),
    retry: false,
    enabled,
  })
  const telemetry = useQuery({
    ...whiskersLatestTelemetryQuery(scope.projectIds),
    retry: false,
    enabled,
  })
  const destinations = useQuery({ ...integrationsQuery(), retry: false })
  const owner = foreignOwnerIn(scope, orgs.data)
  const places = (destinations.data ?? []).filter(({ organization }) =>
    isInScope(scope, { organization }),
  )
  // Which step comes first depends on who is connected; destinations that exist show without that.
  const destinationReads = places.length ? [destinations] : [destinations, orgs]
  const keys = useQuery({ ...apiKeysQuery(), retry: false })
  // A worker that does not answer says nothing against GitHub: what studio knows of it still shows.
  const { isPending, errorUpdateCount } = reviewer
  const worker = { data: null, isPending, errorUpdateCount }

  const groups: ConnectionGroup[] = [
    {
      label: 'Coming in',
      entries: [
        owner
          ? { name: 'GitHub', status: 'elsewhere', owner, subject: 'Repositories', scope }
          : entryOf('GitHub', [orgs, repositories, worker], () =>
              githubConnection(
                (orgs.data ?? []).filter(({ login }) => isInScope(scope, { organization: login })),
                (repositories.data ?? []).filter((repository) =>
                  isInScope(scope, { repository: slugOf(repository) }),
                ),
                instance.data?.githubApp.installUrl,
                reviewer.isError ? undefined : reviewer.data?.github,
              ),
            ),
        entryOf('Error SDKs', [projects], () =>
          errorsConnection(
            (projects.data ?? []).filter(({ id }) => isInScope(scope, { projectId: id })),
          ),
        ),
        entryOf(
          'Logs and traces',
          scope.value ? [projects, services, telemetry] : [services, telemetry],
          () => telemetryConnection(services.data ?? [], telemetry.data),
        ),
      ],
    },
    {
      label: 'Going out',
      entries: [
        owner
          ? { name: 'Alert destinations', status: 'elsewhere', owner, subject: 'Destinations' }
          : entryOf('Alert destinations', destinationReads, () =>
              destinationsConnection(places, orgs.data?.length !== 0),
            ),
        entryOf('Coding agents', [keys], () => agentsConnection(keys.data ?? [])),
      ],
    },
  ]
  // On a phone a line grows by one when it is known, and would push those under it one by one.
  const isRevealed = useIsRevealed(groups.some(isLoading))

  return {
    scope,
    isRefreshFailed: orgs.isRefetchError || repositories.isRefetchError,
    isUnknown: isUnknownScope(scope, { repositories: repositories.data, organizations: orgs.data }),
    groups: isRevealed ? groups : groups.map(asLoading),
  }
}
