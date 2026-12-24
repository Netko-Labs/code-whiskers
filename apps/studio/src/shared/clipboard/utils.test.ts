import { afterEach, describe, expect, test } from 'bun:test'
import { copyText } from './utils'

function giveClipboard(clipboard: unknown) {
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true })
}

afterEach(() => giveClipboard(undefined))

describe('copyText', () => {
  test('is copied once the browser has taken it', async () => {
    const taken: string[] = []
    giveClipboard({ writeText: async (text: string) => void taken.push(text) })
    expect(await copyText('cw_123')).toBe(true)
    expect(taken).toEqual(['cw_123'])
  })

  test('is not when the browser refuses, or has none, as on plain http', async () => {
    giveClipboard({ writeText: () => Promise.reject(new Error('NotAllowedError')) })
    expect(await copyText('cw_123')).toBe(false)
    giveClipboard(undefined)
    expect(await copyText('cw_123')).toBe(false)
  })
})
