import { afterEach, expect, spyOn, test } from 'bun:test'
import { authClient } from '@/integrations/auth'
import { useConsoleStore } from '../../use-console-store'
import { signOutOrSay } from './utils'

afterEach(() => useConsoleStore.getState().clearToast())

test('a sign-out that fails says so, because the session is still open', async () => {
  const signOut = spyOn(authClient, 'signOut').mockRejectedValue(new TypeError('fetch failed'))
  await signOutOrSay()
  signOut.mockRestore()

  const { toast } = useConsoleStore.getState()
  expect(toast?.isFailure).toBe(true)
  expect(toast?.message).not.toContain('fetch failed')
})
