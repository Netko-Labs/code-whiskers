import { endOtherSessions, endSession } from '@/integrations/auth'
import { failureReason } from '@/shared/failure-reason'
import { flash, flashFailure } from '../flash'

/** Leaves the console. `endSession` throws the sentence to show when the session is still open. */
export async function signOutOrSay(): Promise<void> {
  await endSession().catch((error: Error) => flashFailure(error.message))
}

export async function signOutOthersOrSay(): Promise<void> {
  await endOtherSessions().then(
    () => flash('Signed out everywhere else'),
    (error: unknown) =>
      flashFailure(`Your other browsers are still signed in: ${failureReason(error)}`),
  )
}
