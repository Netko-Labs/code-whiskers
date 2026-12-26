import { describe, expect, test } from 'bun:test'
import type { SentryEvent } from '@code-whiskers/whiskers-domain'
import { eventCulpritOf, fingerprintOf, legacyFingerprintOf } from '../src/tracker'

const thrownIn = (filename: string, fn = 'showTotal'): SentryEvent => ({
  exception: {
    values: [
      {
        type: 'TypeError',
        value: "Cannot read properties of undefined (reading 'total')",
        stacktrace: { frames: [{ in_app: true, filename, function: fn }] },
      },
    ],
  },
})
const keyOf = (filename: string, fn?: string) => fingerprintOf(thrownIn(filename, fn))

describe('a script that stands in the page', () => {
  test.each([
    'https://shop.test/orders/4712',
    'https://shop.test/orders?page=2&sort=total#latest',
    'https://shop.test/orders.php?id=4711',
    'https://shop.test/people/ada.lovelace',
    'https://shop.test/',
    'https://shop.test',
  ])('is one issue, also where the page is %s', (address) => {
    expect(keyOf(address)).toBe(keyOf('https://shop.test/orders/4711'))
    expect(eventCulpritOf(thrownIn(address))).toBe(`${address}:showTotal`)
  })

  test('is two where two functions threw it, or two sites', () => {
    const key = keyOf('https://shop.test/orders/4711')
    expect(keyOf('https://shop.test/orders/4711', 'showTax')).not.toBe(key)
    expect(keyOf('https://docs.test/orders/4711')).not.toBe(key)
  })

  test('goes on in the issue that was opened under its address', () => {
    const event = thrownIn('https://shop.test/orders/4711')
    expect(legacyFingerprintOf(event)).toEndWith('|https://shop.test/orders/4711:showTotal')
  })
})

test.each([
  'http://localhost:5173/src/orders/total.tsx?t=1766700000000',
  'http://localhost:3000/_nuxt/pages/orders.vue',
  'https://shop.test/pkg/engine.wasm',
])('%s is a file, and keeps its path', (address) => {
  expect(keyOf(address)).toEndWith(`|${address}:showTotal`)
})
