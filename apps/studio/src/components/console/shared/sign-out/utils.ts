import { endOtherSessions, endSession } from '@/integrations/auth'
import { failureReason } from '@/shared/failure-reason'
import { flash, flashFailure } from '../flash'

/** A second press while the first is on its way gets that one's answer. */
function sentOnce(send: () => Promise<void>): () => Promise<void> {
  let underWay: Promise<void> | undefined
  return () => {
    underWay ??= send().finally(() => {
      underWay = undefined
    })
    return underWay
  }
}

/** Leaves the console. `endSession` throws the sentence to show when the session is still open. */
export const signOutOrSay = sentOnce(() =>
  endSession().catch((error: Error) => flashFailure(error.message)),
)

export const signOutOthersOrSay = sentOnce(() =>
  endOtherSessions().then(
    () => flash('Signed out everywhere else'),
    (error: unknown) =>
      flashFailure(`Your other browsers are still signed in: ${failureReason(error)}`),
  ),
)
