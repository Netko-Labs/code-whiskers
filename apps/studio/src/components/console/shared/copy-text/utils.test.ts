import { afterEach, expect, test } from 'bun:test'
import { useConsoleStore } from '../../use-console-store'
import { copyAndSay } from './utils'

afterEach(() => useConsoleStore.getState().clearToast())

test('a browser without a clipboard, as on plain http, is said and not called copied', async () => {
  await copyAndSay('cw_123', 'Key')
  expect(useConsoleStore.getState().toast?.message).toBe('The browser refused the clipboard')
})
