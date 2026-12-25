import { endSession } from '@/integrations/auth'
import { useConsoleStore } from '../../use-console-store'

/** Leaves the console. `endSession` throws the sentence to show when the session is still open. */
export async function signOutOrSay(): Promise<void> {
  await endSession().catch((error: Error) => useConsoleStore.getState().flashFailure(error.message))
}
