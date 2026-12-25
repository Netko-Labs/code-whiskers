import { hasInstanceAccess, type RealtimeRefusal } from '@code-whiskers/studio-service'
import { signedInCaller } from './session'
import type { RealtimeCaller } from './types'

/** The socket's caller, held to the same bar as `/v1`, or why they may not have one. */
export async function realtimeCallerOf(
  headers: Headers,
): Promise<RealtimeCaller | RealtimeRefusal> {
  const signedIn = await signedInCaller(headers)
  if (!signedIn) return 'signed-out'
  const { user, session } = signedIn
  if (!(await hasInstanceAccess(user.id))) return 'no-access'
  return { sessionId: session.id, userId: user.id, expiresAt: new Date(session.expiresAt) }
}
