import { afterEach, expect, spyOn, test } from 'bun:test'
import { authClient } from '@/integrations/auth'
import { withWindow } from '@/shared/open-window'
import { useConsoleStore } from '../../use-console-store'
import { signOutOrSay, signOutOthersOrSay } from './utils'

withWindow()
afterEach(() => useConsoleStore.getState().clearToast())

test('a sign-out that fails says so, because the session is still open', async () => {
  const signOut = spyOn(authClient, 'signOut').mockRejectedValue(new TypeError('fetch failed'))
  await signOutOrSay()
  signOut.mockRestore()

  const { toast } = useConsoleStore.getState()
  expect(toast?.isFailure).toBe(true)
  expect(toast?.message).not.toContain('fetch failed')
})

test('ending the other sessions says whether they ended', async () => {
  const fetched = spyOn(globalThis, 'fetch')
  const saidTo = async (answer: Response) => {
    fetched.mockResolvedValueOnce(answer)
    await signOutOthersOrSay()
    return useConsoleStore.getState().toast
  }
  const done = await saidTo(Response.json({ status: true }))
  const failed = await saidTo(new Response(null, { status: 500 }))
  const [path, sent] = fetched.mock.calls[0] ?? []
  fetched.mockRestore()

  expect([path, sent?.method]).toEqual(['/api/auth/revoke-other-sessions', 'POST'])
  expect(done).toMatchObject({ message: 'Signed out everywhere else', onUndo: undefined })
  expect(failed?.isFailure).toBe(true)
  expect(failed?.message).toStartWith('Your other browsers are still signed in: the server')
})

test('a double click ends the other sessions once, and the next press asks again', async () => {
  const fetched = spyOn(globalThis, 'fetch').mockImplementation((async () =>
    Response.json({ status: true })) as unknown as typeof fetch)
  await Promise.all([signOutOthersOrSay(), signOutOthersOrSay()])
  const afterTwoClicks = fetched.mock.calls.length
  await signOutOthersOrSay()
  const afterAnother = fetched.mock.calls.length
  fetched.mockRestore()

  expect([afterTwoClicks, afterAnother]).toEqual([1, 2])
})
