import { queryOptions } from '@tanstack/react-query'
import { fetchStudio, STUDIO_QUERY_KEY } from '../client'
import { installationListSchema, okSchema } from '../lib'

/** Every GitHub installation this instance knows: let in, waiting for a member, or ignored. */
export const installationsQuery = () =>
  queryOptions({
    queryKey: [STUDIO_QUERY_KEY, 'installations'],
    queryFn: () => fetchStudio('/installations', installationListSchema),
  })

export const decideInstallation = (installationId: number, isApproved: boolean) =>
  fetchStudio(`/installations/${installationId}`, okSchema, 'PATCH', { isApproved })
