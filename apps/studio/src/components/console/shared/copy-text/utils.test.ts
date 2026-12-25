import { afterEach, expect, test } from 'bun:test'
import { useConsoleStore } from '../../use-console-store'
import { copyOrSay } from './utils'

afterEach(() => useConsoleStore.getState().clearToast())

test('a browser without a clipboard, as on plain http, is said and not called copied', async () => {
  expect(await copyOrSay('cw_123')).toBe(false)
  expect(useConsoleStore.getState().toast).toMatchObject({
    message: 'Not copied: the browser refused the clipboard.',
    isFailure: true,
  })
})
