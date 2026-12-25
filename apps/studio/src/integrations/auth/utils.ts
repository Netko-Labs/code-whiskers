import { hashKey, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { isAccessRefusal, ResponseError } from '@/integrations/observability'
import { viewerQuery } from '@/integrations/studio-api'
import { authClient } from './client'

const STILL_SIGNED_IN = 'You are still signed in: CodeWhiskers did not answer. Try again.'

/**
 * A refused read says something changed about the person, not about the page: asking who they are
 * lets the console's gate decide. That question itself is left out, or it would ask forever.
 */
export function recheckOnRefusal(
  queryClient: QueryClient,
  error: unknown,
  refused?: QueryKey,
): void {
  if (!isAccessRefusal(error)) return
  if (refused && hashKey(refused) === hashKey(viewerQuery().queryKey)) return
  void recheckAccess(queryClient)
}

/**
 * Whether this person still gets in. One question at a time: ten refusals in a row share the answer
 * to the first. While studio does not answer, its last answer stands.
 */
export async function recheckAccess(queryClient: QueryClient): Promise<boolean> {
  const { queryKey } = viewerQuery()
  await queryClient.refetchQueries({ queryKey, exact: true }, { cancelRefetch: false })
  const viewer = queryClient.getQueryState(queryKey)
  return !!viewer?.data?.hasAccess && !isAccessRefusal(viewer.error)
}

/**
 * Leaves with a full load, so nothing this person read or typed stays for the next one. When it
 * fails it throws a sentence to show, because the session is still open.
 */
export async function endSession(goTo = '/sign-in'): Promise<void> {
  const failure = await authClient
    .signOut()
    .then(({ error }) => error)
    .catch(() => ({ status: 0 }))
  if (failure) throw new ResponseError(STILL_SIGNED_IN, failure.status)
  window.sessionStorage.clear()
  window.location.assign(goTo)
}
