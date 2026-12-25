import { describe, expect, test } from 'bun:test'
import type { SentryEvent } from '@code-whiskers/whiskers-domain'
import {
  eventCulpritOf,
  fingerprintOf,
  legacyFingerprintOf,
  levelOf,
  MAX_ISSUE_TITLE,
  MAX_KEY_BYTES,
  messageOf,
  titleOf,
  UNTITLED_EVENT,
} from '../src/tracker'

const SOURCE = { filename: '/app/src/orders.ts', module: 'src:orders', function: 'createOrder' }

const thrown = (type: string, value: string, frame?: Record<string, unknown>): SentryEvent => ({
  exception: {
    values: [
      { type, value, ...(frame && { stacktrace: { frames: [{ in_app: true, ...frame }] } }) },
    ],
  },
})

const thrownAt = (frame: Record<string, unknown>): SentryEvent => ({
  exception: {
    values: [
      {
        type: 'Error',
        value: 'request failed',
        stacktrace: {
          frames: [
            { in_app: true, ...frame },
            { filename: '/app/node_modules/pg/client.js', function: 'query', in_app: true },
          ],
        },
      },
    ],
  },
})

describe('what an event is called', () => {
  test('chained exceptions group and title by the thrown error, not its cause', () => {
    const chained = {
      exception: {
        values: [
          { type: 'ECONNREFUSED', value: 'connect failed' },
          { type: 'SyncError', value: 'sync aborted' },
        ],
      },
    }
    expect(messageOf(chained)).toBe('SyncError: sync aborted')
    expect(fingerprintOf(chained)).toBe('SyncError|sync aborted')
    expect(levelOf(chained)).toBe('error')
    expect(levelOf({ message: 'plain warning' })).toBe('info')
  })

  test.each([
    [{ message: '  ' }, UNTITLED_EVENT],
    [{ exception: { values: [{ type: '', value: '' }] } }, UNTITLED_EVENT],
    [{ exception: { values: [{ type: 'Error', value: ' ' }] } }, 'Error'],
    [{ logentry: { message: '%s failed', formatted: 'Payment failed' } }, 'Payment failed'],
    [{ message: { message: '%s failed' } }, '%s failed'],
  ])('%p has a title', (event, title) => {
    expect(titleOf(event)).toBe(title)
  })

  test('a title is cut, the message is not', () => {
    const event = thrown('Error', 'x'.repeat(5_000))
    expect(titleOf(event)).toHaveLength(MAX_ISSUE_TITLE)
    expect(messageOf(event)).toHaveLength(5_007)
  })
})

describe('keys of open issues that must never move', () => {
  test.each([
    [
      thrown('TypeError', "Cannot read properties of undefined (reading 'unit_amount')", SOURCE),
      "TypeError|Cannot read properties of undefined (reading 'unit_amount')|src:orders:createOrder",
    ],
    [
      thrown('error', 'duplicate key value violates unique constraint "orders_key"', SOURCE),
      'error|duplicate key value violates unique constraint "orders_key"|src:orders:createOrder',
    ],
    [
      thrown('KeyError', "'user'", { module: 'app.views', function: 'checkout' }),
      "KeyError|'user'|app.views:checkout",
    ],
    [
      thrown('Error', "The server's HTML didn't match\n  the client's  ", SOURCE),
      "Error|The server's HTML didn't match\n  the client's  |src:orders:createOrder",
    ],
    [
      thrown('Error', 'Payment sheet closed', {
        filename: 'https://shop.test/src/lesson-chapter1.js',
        function: 'close',
      }),
      'Error|Payment sheet closed|https://shop.test/src/lesson-chapter1.js:close',
    ],
    [
      thrown('Error', 'Minified React error #418; visit https://react.dev/errors/418?args[]=', {
        filename: 'https://shop.test/react.js',
        function: 'Xy',
      }),
      'Error|Minified React error #418; visit https://react.dev/errors/418?args[]=|https://shop.test/react.js:Xy',
    ],
    [thrown('NSURLErrorDomain', 'Code: -1001'), 'NSURLErrorDomain|Code: -1001'],
    [thrown('Error', 'Unknown currency "eur"'), 'Error|Unknown currency "eur"'],
    [thrown('AbortError', 'The operation was aborted.'), 'AbortError|The operation was aborted.'],
    [{ exception: { values: [{ value: 'Script error.' }] } }, 'Error|Script error.'],
    [{ message: 'Sync is behind, utf8 and http2' }, 'msg|Sync is behind, utf8 and http2'],
    [
      {
        logentry: {
          message: 'Payment %s failed',
          params: ['p_1'],
          formatted: 'Payment p_1 failed',
        },
      },
      'msg|Payment %s failed',
    ],
    [
      { ...thrown('Error', 'User 42 not found', SOURCE), fingerprint: ['timeout', 'order-4711'] },
      'timeout|order-4711',
    ],
  ])('%#', (event, key) => {
    expect(fingerprintOf(event)).toBe(key)
    expect(legacyFingerprintOf(event)).toBe(key)
  })
})

describe('one error, however its values read', () => {
  test.each([
    ['User 42 not found', 'User 9731 not found'],
    [
      'Order 8f3a2b1c-1111-4c2d-9e8f-001122334455 is gone',
      'Order ckv9z3k1x0000qzrmn831i7rn is gone',
    ],
    ['ada@example.com is taken', 'grace.hopper+x@navy.mil is taken'],
    ['connect ECONNREFUSED 10.0.3.4:5432', 'connect ECONNREFUSED 10.0.3.9:6432'],
    ['Slot 2026-12-01T10:00:00.000Z is taken', 'Slot 2027-01-09T08:30:00+02:00 is taken'],
    [
      'Failed query: select * from "orders" where "id" in ($1, $2)\nparams: 4,5',
      'Failed query: select * from "orders" where "id" in ($1, $2, $3)\nparams: a, b\nc,d',
    ],
    [
      'Failed query: insert into "orders" ("id") values ($1, $2)\nparams: a,b',
      'Failed query: insert into "orders" ("id") values ($1, $2), ($3, $4)\nparams: a,b,c,d',
    ],
  ])('%p and %p', (one, other) => {
    expect(fingerprintOf(thrown('Error', one, SOURCE))).toBe(
      fingerprintOf(thrown('Error', other, SOURCE)),
    )
    expect(fingerprintOf(thrown('Error', one))).toBe(fingerprintOf(thrown('Error', other)))
    expect(fingerprintOf({ message: one })).toBe(fingerprintOf({ message: other }))
  })

  test('quoted text is a value next to a frame, and all there is to go by without one', () => {
    const [a, b] = ["Unknown plan 'gold'", "Unknown plan 'silver'"]
    expect(fingerprintOf(thrown('Error', a, SOURCE))).toBe(
      fingerprintOf(thrown('Error', b, SOURCE)),
    )
    expect(fingerprintOf(thrown('Error', a))).not.toBe(fingerprintOf(thrown('Error', b)))
  })

  test('a code is the error where nothing else was said, and a value next to a message', () => {
    const ios = (value: string) => fingerprintOf(thrown('NSURLErrorDomain', value))
    expect(ios('Code: -1001')).not.toBe(ios('Code: -1009'))
    expect(ios('No answer from 10.0.3.4 (Code: 7)')).toBe(ios('No answer from 10.0.3.9 (Code: 7)'))
  })

  test('names in the code and in the schema still tell two errors of one line apart', () => {
    const reading = (name: string) =>
      thrown('TypeError', `Cannot read properties of undefined (reading '${name}')`, SOURCE)
    const missing = (name: string) => thrown('error', `relation "${name}" does not exist`, SOURCE)
    expect(fingerprintOf(reading('id'))).not.toBe(fingerprintOf(reading('map')))
    expect(fingerprintOf(missing('order'))).not.toBe(fingerprintOf(missing('cart')))
  })
})

describe('the frame in a key', () => {
  test('the top in-app frame splits same-message errors from different code', () => {
    const users = thrownAt({ filename: '/app/src/users.ts', function: 'loadUser' })
    const orders = thrownAt({ filename: '/app/src/orders.ts', function: 'loadOrder' })
    expect(fingerprintOf(users)).toBe('Error|request failed|/app/src/users.ts:loadUser')
    expect(fingerprintOf(users)).not.toBe(fingerprintOf(orders))
  })

  test('a root-relative module beats an absolute filename', () => {
    const event = thrownAt({ filename: '/srv/r7/users.ts', module: 'users', function: 'load' })
    expect(fingerprintOf(event)).toBe('Error|request failed|users:load')
  })

  test('line moves within a function keep the group', () => {
    const at = (lineno: number) => thrownAt({ filename: '/app/src/a.ts', function: 'run', lineno })
    expect(fingerprintOf(at(10))).toBe(fingerprintOf(at(42)))
  })

  test('frames outside the app never enter the fingerprint', () => {
    const vendored = thrownAt({ filename: '/app/src/a.ts', function: 'run', in_app: false })
    expect(fingerprintOf(vendored)).toBe('Error|request failed')
  })

  test('an odd field costs that field, not the frames around it', () => {
    const event = thrownAt({ filename: '/app/src/a.ts', module: 7, function: 'run', in_app: 'yes' })
    expect(fingerprintOf(event)).toBe('Error|request failed|/app/src/a.ts:run')
  })

  test('a malformed stacktrace falls back to exception identity', () => {
    const odd = { exception: { values: [{ type: 'E', value: 'v', stacktrace: { frames: 'x' } }] } }
    expect(fingerprintOf(odd)).toBe('E|v')
  })

  test.each([
    ['/assets/index-BkX3f9aQ.js', '/assets/index-D_x-9aBc.js', '/assets/index-<hash>.js:'],
    ['/js/main.8f3a2b1c.chunk.js', '/js/main.01c4d5e6f7a8.chunk.js', '/js/main.<hash>.chunk.js:'],
    ['/chunk-2X4K7QWE.js', '/chunk-ZZ7YQ2AB.js', '/chunk-<hash>.js:'],
    [
      'app:///_next/static/chunks/0a1b2c3d4e5f6a7b.js',
      'app:///_next/static/chunks/9c1b2c3d4e5f6a7b.js',
      'app:///_next/static/chunks/<hash>.js:',
    ],
    ['/js/vendor.min.js?v=1.2.3', '/js/vendor.min.js?v=1.2.4', '/js/vendor.min.js:'],
  ])('a new build of %p is the same code', (one, other, culprit) => {
    const key = fingerprintOf(thrownAt({ filename: one, function: 'Xy' }))
    expect(key).toBe(`Error|request failed|${culprit}`)
    expect(fingerprintOf(thrownAt({ filename: other, function: 'e' }))).toBe(key)
  })

  test.each(['/assets/entry.js', 'app:///main.jsbundle', 'app:///index.android.bundle'])(
    'a build that calls its file %s every time is known by its endless lines',
    (filename) => {
      const inBundle = (name: string, colno: number) =>
        thrownAt({ filename, function: name, colno })
      const key = fingerprintOf(inBundle('xd', 28_460))
      expect(key).toBe(`Error|request failed|${filename}:`)
      expect(fingerprintOf(inBundle('Qe', 27_981))).toBe(key)
      expect(legacyFingerprintOf(inBundle('xd', 28_460))).toBe(`${key}xd`)
      expect(fingerprintOf(inBundle('loadCart', 14))).toBe(`${key}loadCart`)
    },
  )
})

describe('a file name without end', () => {
  test.each(['-', '-a1', '?', '.js?'])('%p over and over does not hold up the ingest', (part) => {
    const filename = `${part.repeat(100_000)}\n.js`
    const startedAt = performance.now()
    const key = fingerprintOf(thrownAt({ filename, function: 'run' }))
    expect(performance.now() - startedAt).toBeLessThan(1_000)
    expect(key.startsWith(`Error|request failed|${part}`)).toBe(true)
  })

  test('is cut for the reader, like the title', () => {
    const event = thrownAt({ filename: 'a/'.repeat(5_000), function: 'run' })
    expect(eventCulpritOf(event)).toHaveLength(MAX_ISSUE_TITLE)
  })
})

describe('SDK fingerprints', () => {
  const event = thrown('Error', 'User 42 not found', SOURCE)
  const other = thrown('Error', 'Queue is full', SOURCE)

  test.each(['{{ default }}', '{{default}}'])('%p is the key the event has anyway', (token) => {
    expect(fingerprintOf({ ...event, fingerprint: [token] })).toBe(fingerprintOf(event))
    expect(fingerprintOf({ ...event, fingerprint: [token] })).not.toBe(
      fingerprintOf({ ...other, fingerprint: [token] }),
    )
  })

  test('the default token next to a value splits further instead of merging', () => {
    const inTenant = (tenant: string, from = event) =>
      fingerprintOf({ ...from, fingerprint: ['{{ default }}', tenant] })
    expect(inTenant('a')).toBe(`${fingerprintOf(event)}|a`)
    expect(inTenant('a')).not.toBe(inTenant('b'))
    expect(inTenant('a')).not.toBe(inTenant('a', other))
  })

  test('an issue that lumped every error under the token keeps none of them', () => {
    expect(legacyFingerprintOf({ ...event, fingerprint: ['{{ default }}'] })).toBeNull()
  })
})

describe('long keys', () => {
  const wall = (end: string) => thrown('Error', `${'lorem ipsum '.repeat(400)}${end}`, SOURCE)

  test('fit the index, and still differ where the text does', () => {
    const key = fingerprintOf(wall('dolor'))
    expect(Buffer.byteLength(key)).toBeLessThan(MAX_KEY_BYTES)
    expect(key.startsWith('Error|lorem ipsum')).toBe(true)
    expect(fingerprintOf(wall('dolor'))).toBe(key)
    expect(fingerprintOf(wall('sit amet'))).not.toBe(key)
  })

  test('a long SDK fingerprint too', () => {
    const key = fingerprintOf({ message: 'x', fingerprint: ['é'.repeat(3_000)] })
    expect(Buffer.byteLength(key)).toBeLessThan(MAX_KEY_BYTES)
  })
})
