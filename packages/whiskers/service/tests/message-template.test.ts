import { describe, expect, test } from 'bun:test'
import type { SentryEvent } from '@code-whiskers/whiskers-domain'
import { fingerprintOf, messageOf, titleOf } from '../src/tracker'

describe('a message whose values came apart from it', () => {
  test.each([
    ['User %s not found', ['ada'], 'User ada not found'],
    ['%d of %-5.1f lines, %s', [3, 7.5, null], '3 of 7.5 lines, null'],
    ['%(who)s left %(who)s', { who: 'ada' }, 'ada left ada'],
    ['100%% of %s', [{ id: 4 }], '100% of {"id":4}'],
    ['%s and %s', ['one'], 'one and %s'],
    ['No %(constructor)s, 95% full', {}, 'No %(constructor)s, 95% full'],
    ['%s failed', undefined, '%s failed'],
  ])('%p has the values its SDK sent apart: %j', (message, params, title) => {
    expect(messageOf({ logentry: { message, params } })).toBe(title)
    expect(messageOf({ message: { message, params } })).toBe(title)
    expect(fingerprintOf({ logentry: { message, params } })).toBe(
      fingerprintOf({ logentry: { message } }),
    )
  })

  test('a template that repeats a long value does not grow without end', () => {
    const logentry = { message: '%(a)s'.repeat(50_000), params: { a: 'x'.repeat(50_000) } }
    expect(messageOf({ logentry }).length).toBeLessThan(300_000)
  })
})

describe('the template of a message', () => {
  test('groups what it was filled with', () => {
    const filled = (name: string) => ({
      message: { message: 'User %s not found', formatted: `User ${name} not found` },
    })
    expect(fingerprintOf(filled('ada'))).toBe(fingerprintOf(filled('grace')))
  })

  test('also where the SDK names the place a message was sent from as an exception', () => {
    const sentFrom = (name: string, fn = 'closeCart'): SentryEvent => ({
      logentry: { message: 'Cart of %s is empty', params: [name] },
      exception: {
        values: [
          {
            value: `Cart of ${name} is empty`,
            stacktrace: { frames: [{ filename: 'src/cart.ts', function: fn, in_app: true }] },
          },
        ],
      },
    })
    expect(fingerprintOf(sentFrom('ada'))).toBe(fingerprintOf(sentFrom('grace')))
    expect(fingerprintOf(sentFrom('ada'))).not.toBe(fingerprintOf(sentFrom('ada', 'openCart')))
    expect(titleOf(sentFrom('ada'))).toBe('Cart of ada is empty')
  })

  test('an error that was logged goes by the error, not by the words around it', () => {
    const logged = (words: string) => ({
      exception: { values: [{ type: 'OperationalError', value: 'could not connect' }] },
      logentry: { message: words },
    })
    expect(fingerprintOf(logged('Payment %s failed'))).toBe(fingerprintOf(logged('Try %d failed')))
  })
})
