import { useQuery } from '@tanstack/react-query'
import {
  apiKeysQuery,
  instanceQuery,
  integrationsQuery,
  organizationsQuery,
  repositoriesQuery,
} from '@/integrations/studio-api'
import {
  whiskersLatestTelemetryQuery,
  whiskersProjectsQuery,
  whiskersServicesQuery,
} from '@/integrations/whiskers'
import { LAST_DAY } from '../constants'
import type { ConnectionGroup } from '../types'
import {
  agentsConnection,
  destinationsConnection,
  entryOf,
  errorsConnection,
  githubConnection,
  telemetryConnection,
} from '../utils'

/** What feeds this instance and what it feeds. */
export function useConnections(): ConnectionGroup[] {
  const instance = useQuery({ ...instanceQuery(), retry: false })
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const repositories = useQuery({ ...repositoriesQuery(), retry: false })
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const services = useQuery({ ...whiskersServicesQuery(undefined, LAST_DAY), retry: false })
  const telemetry = useQuery({ ...whiskersLatestTelemetryQuery(undefined), retry: false })
  const destinations = useQuery({ ...integrationsQuery(), retry: false })
  const keys = useQuery({ ...apiKeysQuery(), retry: false })

  return [
    {
      label: 'Coming in',
      entries: [
        entryOf('GitHub', [orgs, repositories], () =>
          githubConnection(
            orgs.data ?? [],
            repositories.data ?? [],
            instance.data?.githubApp.installUrl,
          ),
        ),
        entryOf('Error SDKs', [projects], () => errorsConnection(projects.data ?? [])),
        entryOf('Logs and traces', [services, telemetry], () =>
          telemetryConnection(services.data ?? [], telemetry.data),
        ),
      ],
    },
    {
      label: 'Going out',
      entries: [
        entryOf('Alert destinations', [destinations], () =>
          destinationsConnection(destinations.data ?? []),
        ),
        entryOf('Coding agents', [keys], () => agentsConnection(keys.data ?? [])),
      ],
    },
  ]
}
