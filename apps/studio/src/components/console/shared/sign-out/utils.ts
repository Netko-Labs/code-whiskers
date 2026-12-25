import { endSession } from '@/integrations/auth'
import { flashFailure } from '../flash'

/** Leaves the console. `endSession` throws the sentence to show when the session is still open. */
export async function signOutOrSay(): Promise<void> {
  await endSession().catch((error: Error) => flashFailure(error.message))
}
