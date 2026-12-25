import { describe, expect, test } from 'bun:test'
import type { SentryEvent } from '@code-whiskers/whiskers-domain'
import { normalizeEvent } from '../src/queries/tracker'
import { eventCulpritOf, fingerprintOf } from '../src/tracker'

/** As a browser's SDK sends it: what the engine brings along is marked as the app's own. */
const parsedIn = (fn: string, engineFile = '<anonymous>'): SentryEvent => ({
  exception: {
    values: [
      {
        type: 'SyntaxError',
        value: 'Unexpected token \'<\', "<!DOCTYPE "... is not valid JSON',
        stacktrace: {
          frames: [
            { filename: 'https://shop.test/src/cart.ts', function: fn, in_app: true },
            { filename: engineFile, function: 'JSON.parse', in_app: true },
          ],
        },
      },
    ],
  },
})

describe("a function of the engine's own", () => {
  test.each(['<anonymous>', '[native code]'])('%p is not where an error came from', (file) => {
    const event = parsedIn('loadCart', file)
    expect(eventCulpritOf(event)).toBe('https://shop.test/src/cart.ts:loadCart')
    expect(fingerprintOf(event)).not.toBe(fingerprintOf(parsedIn('loadUser', file)))
  })

  test('is a library to a reader, below the first frame of ours', () => {
    const { frames } = normalizeEvent(parsedIn('loadCart'))
    expect(frames.map(({ function: fn, isInApp }) => [fn, isInApp])).toEqual([
      ['JSON.parse', false],
      ['loadCart', true],
    ])
  })
})
