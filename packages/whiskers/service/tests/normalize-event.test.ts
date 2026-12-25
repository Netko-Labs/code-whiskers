import { describe, expect, test } from 'bun:test'
import { normalizeEvent } from '../src/queries/tracker'

const frame = (filename: string, fn: string, patch: Record<string, unknown> = {}) => ({
  filename,
  function: fn,
  lineno: 20,
  colno: 12,
  in_app: true,
  ...patch,
})

/** As `@sentry/node` sends a Drizzle failure our code wrapped: innermost cause first. */
const CHAINED = {
  level: 'error',
  timestamp: 1798084434.015,
  transaction: 'POST /api/orders',
  server_name: 'web-1',
  sdk: { name: 'sentry.javascript.node', version: '11.4.0' },
  exception: {
    values: [
      {
        type: 'PostgresError',
        value: 'violates foreign key constraint "order_customer_id_fkey"',
        stacktrace: { frames: [frame('/app/src/database.ts', 'send')] },
        mechanism: { type: 'chained', handled: true, source: 'cause', parent_id: 1 },
      },
      {
        type: 'Error',
        value: 'Failed query: insert into "order" …',
        stacktrace: { frames: [frame('/app/src/database.ts', 'insertOrder')] },
      },
      {
        type: 'OrderError',
        value: 'Could not create the order',
        stacktrace: {
          frames: [
            frame('/app/node_modules/express/router.js', 'handle', { in_app: false }),
            frame('/app/src/orders.ts', 'createOrder', {
              pre_context: [
                '  try {',
                '    return await insertOrder(order)',
                '  } catch (cause) {',
              ],
              context_line: "    throw new OrderError('Could not create the order', { cause })",
              post_context: ['  }', '}'],
            }),
          ],
        },
        mechanism: { type: 'express', handled: false },
      },
    ],
  },
  contexts: {
    trace: { trace_id: 'abc', span_id: 'def' },
    cart: { id: 'cart_81', coupon: { code: 'WINTER' } },
  },
}

describe('what was thrown', () => {
  const detail = normalizeEvent(CHAINED)

  test('the thrown error comes first, then each cause with its own stack', () => {
    expect(detail.message).toBe('OrderError: Could not create the order')
    expect(detail.exceptions.map(({ type }) => type)).toEqual([
      'OrderError',
      'Error',
      'PostgresError',
    ])
    expect(detail.exceptions.map(({ frames }) => frames[0]?.function)).toEqual([
      'createOrder',
      'insertOrder',
      'send',
    ])
    expect(detail.exceptions[0]).toMatchObject({ mechanism: 'express', isHandled: false })
  })

  test('an error that holds several says which of them each one is', () => {
    const { exceptions } = normalizeEvent({
      exception: {
        values: [
          { type: 'TypeError', mechanism: { type: 'chained', source: 'errors[1]' } },
          { type: 'Error', mechanism: { type: 'chained', source: 'errors[0]' } },
          { type: 'AggregateError', mechanism: { type: 'generic', is_exception_group: true } },
        ],
      },
    })
    expect(exceptions.map(({ type, source }) => [type, source])).toEqual([
      ['AggregateError', null],
      ['Error', 'errors[0]'],
      ['TypeError', 'errors[1]'],
    ])
  })

  test('the throwing frame is on top, library frames are marked, source lines come along', () => {
    const { frames } = detail.exceptions[0] ?? {}
    expect(frames?.map(({ isInApp }) => isInApp)).toEqual([true, false])
    expect(frames?.[0]).toMatchObject({
      preContext: ['  try {', '    return await insertOrder(order)', '  } catch (cause) {'],
      context: "    throw new OrderError('Could not create the order', { cause })",
      postContext: ['  }', '}'],
    })
  })

  test('a console from before the chain still finds the thrown stack', () => {
    expect(detail.frames).toEqual(detail.exceptions[0]?.frames ?? [])
  })

  test('a stack longer than the page says how much of it is missing', () => {
    const frames = Array.from({ length: 140 }, (_, i) => frame('/app/src/a.ts', `f${i}`))
    const [thrown] = normalizeEvent({
      exception: { values: [{ type: 'RangeError', stacktrace: { frames } }] },
    }).exceptions
    expect(thrown?.frames[0]?.function).toBe('f139')
    expect(thrown?.totalFrames).toBe(140)
    expect(thrown?.frames.length).toBeLessThan(140)
  })
})

describe('a message without an exception', () => {
  test.each([
    [{ message: 'Retry budget exhausted' }, 'Retry budget exhausted'],
    [{ logentry: { message: 'User %s left', formatted: 'User ada left' } }, 'User ada left'],
    [{ message: { formatted: 'Payment failed' } }, 'Payment failed'],
    [{}, 'Unknown event'],
  ])('%p reads as the issue is titled', (payload, message) => {
    expect(normalizeEvent(payload).message).toBe(message)
  })

  test('the logger that wrote it is told, and the build it came from', () => {
    const logged = { logger: 'shop.payments', dist: 114, logentry: { message: 'Payment failed' } }
    expect(normalizeEvent(logged)).toMatchObject({ logger: 'shop.payments', dist: '114' })
  })

  test('the stack an SDK attached to the running thread is shown', () => {
    const detail = normalizeEvent({
      logentry: { message: 'Queue is slow' },
      threads: {
        values: [
          { current: true, stacktrace: { frames: [frame('app/worker.py', 'drain')] } },
          { stacktrace: { frames: [frame('app/other.py', 'idle')] } },
        ],
      },
    })
    expect(detail.exceptions).toHaveLength(1)
    expect(detail.exceptions[0]?.frames[0]).toMatchObject({ file: 'app/worker.py' })
  })
})

describe('what it was doing', () => {
  test('who, where and with what, as sent', () => {
    const detail = normalizeEvent({
      ...CHAINED,
      tags: [
        ['browser', 'Chrome'],
        ['attempt', 2],
      ],
      user: { id: 5102, email: 'grace@example.com', plan: null },
      extra: { flags: ['new-tax'] },
      request: { method: 'POST', url: 'https://shop.test/api/orders', data: { lines: 3 } },
    })
    expect(detail).toMatchObject({
      occurredAt: '2026-12-24T03:53:54.015Z',
      traceId: 'abc',
      transaction: 'POST /api/orders',
      serverName: 'web-1',
      sdk: 'sentry.javascript.node 11.4.0',
      tags: { browser: 'Chrome', attempt: '2' },
      user: { id: 5102, email: 'grace@example.com', plan: null },
      extra: { flags: ['new-tax'] },
      request: { method: 'POST', url: 'https://shop.test/api/orders', data: { lines: 3 } },
    })
    expect(detail.contexts.cart).toEqual({ id: 'cart_81', coupon: { code: 'WINTER' } })
  })

  test('an address the SDK asked the server to fill in is no address', () => {
    const userOf = (user: object) => normalizeEvent({ user }).user
    expect(userOf({ ip_address: '{{auto}}' })).toBeNull()
    expect(userOf({ id: 7, ip_address: '{{auto}}' })).toEqual({ id: 7 })
    expect(userOf({ ip_address: '203.0.113.9' })).toEqual({ ip_address: '203.0.113.9' })
  })

  test.each([
    ['step=2&token=s3cret'],
    [
      [
        ['step', '2'],
        ['token', 's3cret'],
      ],
    ],
    [{ step: 2, token: 's3cret' }],
  ])('a query sent as %p reads as the text it was', (queryString) => {
    expect(normalizeEvent({ request: { query_string: queryString } }).request?.query).toBe(
      'step=2&token=[hidden]',
    )
  })

  test('nothing sent reads as nothing', () => {
    expect(normalizeEvent({ contexts: { cloud_resource: {} }, request: {} })).toMatchObject({
      user: null,
      extra: null,
      request: null,
      contexts: {},
      tags: {},
    })
  })
})

describe('breadcrumbs', () => {
  test('a crumb that sent only its parts still says what happened', () => {
    const { breadcrumbs } = normalizeEvent({
      breadcrumbs: [
        {
          timestamp: 1798084434.007,
          type: 'http',
          category: 'fetch',
          data: { method: 'POST', url: '/api/cart?token=abc', status_code: 200 },
        },
        { category: 'navigation', data: { from: '/cart', to: '/checkout' } },
        { category: 'query', message: 'select 1', level: 'debug' },
        { category: 'cart', data: { lines: 3, currency: 'EUR' } },
      ],
    })
    expect(breadcrumbs.map(({ message }) => message)).toEqual([
      'POST /api/cart?token=[hidden] → 200',
      '/cart → /checkout',
      'select 1',
      'lines=3 currency=EUR',
    ])
    expect(breadcrumbs[0]).toMatchObject({ timestamp: '2026-12-24T03:53:54.007Z', type: 'http' })
  })

  test.each(['method', 'http.request.method', 'http.method'])(
    'a request names its method as %p, by SDK and version',
    (name) => {
      const data = { [name]: 'PUT', url: 'https://api.test/carts/81', status_code: 204 }
      const [crumb] = normalizeEvent({ breadcrumbs: [{ category: 'http', data }] }).breadcrumbs
      expect(crumb?.message).toBe('PUT https://api.test/carts/81 → 204')
    },
  )

  test('a request from Node keeps the query its SDK sends apart, minus what opens something', () => {
    const url = 'https://api.test/carts'
    const { breadcrumbs } = normalizeEvent({
      breadcrumbs: [
        { data: { url, 'http.request.method': 'GET', 'url.query': 'page=2' } },
        { data: { url, 'http.method': 'GET', 'http.query': '?token=abc' } },
        { data: { url: `${url}?page=2`, method: 'GET' } },
      ],
    })
    expect(breadcrumbs.map(({ message }) => message)).toEqual([
      'GET https://api.test/carts?page=2',
      'GET https://api.test/carts?token=[hidden]',
      'GET https://api.test/carts?page=2',
    ])
  })

  test('an object somebody logged reads as what it held, not as [object Object]', () => {
    const { breadcrumbs } = normalizeEvent({
      breadcrumbs: [
        {
          message: 'refund requested [object Object]',
          data: { arguments: ['refund requested', { orderId: 'A-1042', password: 'x' }] },
        },
        { message: 'took 12 ms', data: { arguments: ['took %d ms', 12] } },
        { message: 'sent [object Object]' },
      ],
    })
    expect(breadcrumbs.map(({ message }) => message)).toEqual([
      'refund requested {"orderId":"A-1042","password":[hidden]}',
      'took 12 ms',
      'sent [object Object]',
    ])
  })

  test('the newest are kept, and the total says how many there were', () => {
    const values = Array.from({ length: 130 }, (_, i) => ({ message: `step ${i}` }))
    const detail = normalizeEvent({ breadcrumbs: { values } })
    expect(detail.breadcrumbs.at(-1)?.message).toBe('step 129')
    expect(detail.breadcrumbs.length).toBeLessThan(130)
    expect(detail.totalBreadcrumbs).toBe(130)
  })
})
