import { GITHUB_AWAY, GITHUB_SPENT } from '@code-whiskers/studio-domain'
import type { Query, QueryClient } from '@tanstack/react-query'
import { isNoAnswer, ResponseError } from '@/integrations/observability'
import { organizationsQuery, repositoriesQuery, STUDIO_QUERY_KEY } from '@/integrations/studio-api'
import { WHISKERS_QUERY_KEY } from '@/integrations/whiskers'
import { failureReason } from '@/shared/failure-reason'
import { slugOf } from '@/shared/github-url'
import { READS_BY_ACCESS } from '../values'

const wasRefused = ({ state }: Query) => state.status === 'error' && !isNoAnswer(state.error)
const isByAccess = (query: Query) => READS_BY_ACCESS.has(query.queryKey[1])

/** Which organizations and repositories this person sees, as one value to compare. */
function accessOf(queryClient: QueryClient): string {
  const organizations = queryClient.getQueryData(organizationsQuery().queryKey)
  const repositories = queryClient.getQueryData(repositoriesQuery().queryKey)
  return JSON.stringify([
    organizations?.map((org) => `${org.installationId} ${org.login}`).sort(),
    repositories?.map((repo) => `${repo.installationId} ${slugOf(repo)}`).sort(),
  ])
}

/**
 * A sync runs on every load and mostly finds what was known, so decisions are asked for again only
 * when it changed what this person sees. It may also have just let them in: every read that was
 * refused until then starts over. One that got no answer is the outage watch's to ask again.
 */
export async function refetchAfterSync(queryClient: QueryClient): Promise<void> {
  const before = accessOf(queryClient)
  const retried = queryClient.invalidateQueries({
    queryKey: [WHISKERS_QUERY_KEY],
    predicate: wasRefused,
  })
  await queryClient.invalidateQueries({
    queryKey: [STUDIO_QUERY_KEY],
    predicate: (query) => !isByAccess(query) || wasRefused(query),
  })
  if (accessOf(queryClient) !== before) {
    await queryClient.invalidateQueries({ queryKey: [STUDIO_QUERY_KEY], predicate: isByAccess })
  }
  await retried
}

/** Read, and none there: this person's first account has still to be connected or approved. */
export const isBeforeFirstAccount = (queryClient: QueryClient): boolean =>
  queryClient.getQueryData(organizationsQuery().queryKey)?.length === 0

/**
 * What to say of a failed sync the console ran by itself: a cause someone can mend, else what it
 * leaves open. Nothing before the first account, where the setup already names the cause.
 */
export function uncheckedNote(error: unknown, hasAccount: boolean): string | null {
  const cause = failureReason(error)
  const isPassing = [GITHUB_AWAY, GITHUB_SPENT].some((reason) => cause.startsWith(reason))
  const isMendable = error instanceof ResponseError && error.status < 500 && !isPassing
  if (isMendable && !hasAccount) return null
  return `GitHub could not be checked: ${isMendable ? cause : 'repositories and access may be out of date'}`
}
