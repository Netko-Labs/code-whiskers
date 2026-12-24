import { hasInstanceAccess } from '@code-whiskers/studio-service'
import { signedInCaller } from './session'
import type { RealtimeCaller, RealtimeRefusal } from './types'

/** The socket's caller, held to the same bar as `/v1`, or why they may not have one. */
export async function realtimeCallerOf(
  headers: Headers,
): Promise<RealtimeCaller | RealtimeRefusal> {
  const signedIn = await signedInCaller(headers)
  if (!signedIn) return 'signed-out'
  if (!(await hasInstanceAccess(signedIn.user.id))) return 'no-access'
  return { userId: signedIn.user.id, expiresAt: new Date(signedIn.session.expiresAt) }
}
