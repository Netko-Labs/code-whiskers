import type { Query, QueryClient } from '@tanstack/react-query'
import { organizationsQuery, repositoriesQuery, STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import { WHISKERS_QUERY_KEY } from '@/integrations/whiskers'
import { READS_BY_ACCESS } from '../values'

const hasFailed = (query: Query) => query.state.status === 'error'
const isByAccess = (query: Query) => READS_BY_ACCESS.has(query.queryKey[1])

/** Which organizations and repositories this person sees, as one value to compare. */
function accessOf(queryClient: QueryClient): string {
  const organizations = queryClient.getQueryData(organizationsQuery().queryKey)
  const repositories = queryClient.getQueryData(repositoriesQuery().queryKey)
  return JSON.stringify([
    organizations?.map((org) => `${org.installationId} ${org.login}`).sort(),
    repositories?.map((repo) => `${repo.installationId} ${repo.owner}/${repo.name}`).sort(),
  ])
}

/**
 * A sync runs on every load and mostly finds what was known, so decisions are asked for again only
 * when it changed what this person sees. It may also have just let them in: every read that was
 * refused until then starts over.
 */
export async function refetchAfterSync(queryClient: QueryClient): Promise<void> {
  const before = accessOf(queryClient)
  const retried = queryClient.invalidateQueries({
    queryKey: [WHISKERS_QUERY_KEY],
    predicate: hasFailed,
  })
  await queryClient.invalidateQueries({
    queryKey: [STUDIO_QUERY_KEY],
    predicate: (query) => !isByAccess(query) || hasFailed(query),
  })
  if (accessOf(queryClient) !== before) {
    await queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY], predicate: isByAccess })
  }
  await retried
}
