import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { instanceQuery } from '@/integrations/studio-api'
import { useOrganizations } from '../../../shared/console-data'
import { usePickedOrganization } from '../../../shared/console-scope'
import { useRetryFailed } from '../../../shared/failed-reads'
import type { OrgChoices } from '../types'
import { currentOrg, orgChoicesOf } from '../utils'

/** The organization lives in the address, like the scope, so a link shows what its sender saw. */
export function useOrgChoices(): OrgChoices {
  const { orgs, status } = useOrganizations()
  const picked = usePickedOrganization()
  const { data: instance } = useQuery({ ...instanceQuery(), retry: false })
  const navigate = useNavigate()

  return {
    status,
    choices: orgChoicesOf(orgs),
    current: currentOrg(orgs, picked),
    installUrl: instance?.githubApp.installUrl ?? null,
    pick: ({ login }) =>
      void navigate({
        to: '.',
        search: (previous) => ({ ...previous, org: login || undefined }),
      }),
    retry: useRetryFailed(),
  }
}
