import { describe, expect, test } from 'bun:test'
import { crumbView, lastCrumbOf } from './crumbs'
import {
  addressOf,
  contextGroups,
  factsOf,
  machineGroups,
  missingParts,
  requestGroups,
  wordsOf,
} from './facts'
import { logsAround } from './logs'
import { instantOf, lateInstantOf, offsetOf } from './moments'
import { eventWith } from './test-fixtures'

const ERROR_AT = new Date('2026-12-24T10:00:00Z')

describe('offsetOf', () => {
  test.each([
    ['2026-12-24T09:59:59.932Z', '−68ms'],
    ['2026-12-24T09:59:55.800Z', '−4.2s'],
    ['2026-12-24T09:58:56Z', '−1m 04s'],
    ['2026-12-24T07:55:00Z', '−2h 05m'],
    ['2026-12-24T10:00:00.120Z', '+120ms'],
    ['2026-12-24T10:00:00Z', '0ms'],
  ])('%s is %s from the error', (at, offset) => {
    expect(offsetOf(at, ERROR_AT)).toBe(offset)
  })

  test('seconds since the epoch count too, and no time is no offset', () => {
    expect(instantOf('1798106399.5')?.toISOString()).toBe('2026-12-24T09:59:59.500Z')
    expect(offsetOf(null, ERROR_AT)).toBe('')
    expect(offsetOf('yesterday', ERROR_AT)).toBe('')
  })
})

test('an event says when it happened once that is long before it came in', () => {
  const receivedAt = new Date('2026-12-24T10:00:00Z')
  const minutesBefore = (minutes: number) => new Date(receivedAt.getTime() - minutes * 60_000)
  const lateOf = (occurredAt: Date | null) => lateInstantOf(eventWith({ receivedAt, occurredAt }))
  expect(lateOf(minutesBefore(6))).toEqual(minutesBefore(6))
  expect(lateOf(minutesBefore(5))).toBeNull()
  expect(lateOf(minutesBefore(-60))).toBeNull()
  expect(lateOf(null)).toBeNull()
})

describe('crumbView', () => {
  const crumb = (level: string, message: string) =>
    crumbView({ timestamp: null, type: null, category: 'fetch', level, message }, ERROR_AT).tone

  test('a refused request is loud even when its SDK logged it as info', () => {
    expect(crumb('info', 'POST /v1/address/verify → 502')).toBe('error')
    expect(crumb('info', 'GET /v1/cart → 404')).toBe('warning')
    expect(crumb('info', 'GET /v1/cart → 200')).toBe('neutral')
    expect(crumb('warning', 'price cache miss')).toBe('warning')
    expect(crumb('error', 'GET /v1/cart → 200')).toBe('error')
  })

  test('a level without a color of its own stays quiet, whatever word it is', () => {
    expect(crumb('log', 'cart opened')).toBe('neutral')
    expect(crumb('constructor', 'cart opened')).toBe('neutral')
  })

  test('the trail ends under the level of the event, which need not be an error', () => {
    const end = lastCrumbOf(eventWith({ level: 'warning', message: 'Inventory sync is behind' }))
    expect(end).toMatchObject({ category: 'warning', tone: 'warning', offset: '0ms' })
    expect(lastCrumbOf(eventWith({ level: 'fatal' })).tone).toBe('error')
  })
})

test('of many log lines the ones nearest the error are shown, the rest folds on its own side', () => {
  const lineAt = (seconds: number) => ({
    timestamp: new Date(ERROR_AT.getTime() + seconds * 1_000),
    level: 'INFO',
    service: 'checkout-api',
    message: `${seconds}s`,
  })
  const logs = [-90, -40, -3, -1, 2, 30].map(lineAt)
  expect(logsAround(logs, ERROR_AT, 3)).toEqual({ earlier: 2, later: 1 })
  expect(logsAround(logs, ERROR_AT, 12)).toEqual({ earlier: 0, later: 0 })
  expect(logsAround([], ERROR_AT, 12)).toEqual({ earlier: 0, later: 0 })
})

describe('factsOf', () => {
  test('groups open into rows, lists of plain values read as a list', () => {
    expect(
      factsOf({
        id: 'cart_81',
        lines: 3,
        coupon: { code: 'WINTER', rules: { min: { eur: 10 } } },
        flags: ['new-tax', 'fast-lane'],
        items: [{ sku: 'A-1' }],
        note: '',
        gone: null,
        empty: {},
      }),
    ).toEqual([
      { label: 'id', value: 'cart_81' },
      { label: 'lines', value: '3' },
      { label: 'coupon.code', value: 'WINTER' },
      { label: 'coupon.rules.min', value: '{"eur":10}' },
      { label: 'flags', value: 'new-tax, fast-lane' },
      { label: 'items', value: '[{"sku":"A-1"}]' },
      { label: 'note', value: '""' },
      { label: 'gone', value: 'null' },
      { label: 'empty', value: '{}' },
    ])
  })
})

test('a long name breaks where a person would break it', () => {
  expect(wordsOf('feature.new-pricing_v2')).toEqual(['feature.', 'new-', 'pricing_', 'v2'])
  expect(wordsOf('region')).toEqual(['region'])
  expect(wordsOf('trailing.')).toEqual(['trailing.'])
})

describe('what an event says about itself', () => {
  const event = eventWith({
    user: { id: 'cus_1' },
    tags: { region: 'iad1' },
    contexts: {
      trace: { trace_id: 'abc' },
      runtime: { name: 'node', version: 'v24.18.0' },
      device: { arch: 'arm64', memory_size: 38_654_705_664 },
      app: { app_memory: 105_627_648, free_memory: 1 },
      cart: { id: 'cart_81' },
    },
  })

  test('what the app put there leads, the machine folds to a line, the trace is a link', () => {
    expect(contextGroups(event).map(({ title }) => title)).toEqual([
      'User',
      'Tags',
      'cart',
      'Event',
    ])
    expect(machineGroups(event).map(({ title, summary }) => [title, summary])).toEqual([
      ['runtime', 'node v24.18.0'],
      ['device', 'arm64'],
      ['app', '2 values'],
    ])
  })

  test.each([
    [{ family: 'iPhone', model: 'iPhone', brand: 'Apple' }, 'iPhone'],
    [{ family: 'Samsung SM-S911B', model: 'SM-S911B', arch: 'arm64' }, 'Samsung SM-S911B arm64'],
  ])('a device that is called the same twice is named once', (device, summary) => {
    expect(machineGroups(eventWith({ contexts: { device } }))[0]?.summary).toBe(summary)
  })

  test('the route is there in full, for a bar too narrow to show it', () => {
    const [facts] = contextGroups(eventWith({ transaction: 'POST /v1/checkout/sessions' }))
    expect(facts?.facts).toContainEqual({
      label: 'transaction',
      value: 'POST /v1/checkout/sessions',
    })
  })

  test('a message without a stack says which logger wrote it, and in which build', () => {
    const [facts] = contextGroups(eventWith({ logger: 'shop.payments', dist: '114' }))
    expect(facts?.facts).toContainEqual({ label: 'logger', value: 'shop.payments' })
    expect(facts?.facts).toContainEqual({ label: 'dist', value: '114' })
  })

  test('parts the SDK did not send are named', () => {
    const exceptions = [
      {
        type: 'Error',
        value: 'boom',
        mechanism: null,
        source: null,
        isHandled: null,
        frames: [],
        totalFrames: 0,
      },
    ]
    expect(missingParts(eventWith({ exceptions }))).toEqual([
      'breadcrumbs',
      'request',
      'user',
      'trace',
    ])
    expect(missingParts(eventWith({ user: { id: 1 }, traceId: 'abc' }))).toEqual([
      'stack trace',
      'breadcrumbs',
      'request',
    ])
  })
})

describe('a request', () => {
  const request = {
    method: 'POST',
    url: 'https://shop.dev/cart?step=address&utm=x',
    query: null,
    headers: { host: 'shop.dev' },
    cookies: { session: '[hidden]', locale: '[hidden]' },
    data: { lines: 2 },
  }

  test('the query is read from the address when it was not sent apart', () => {
    expect(addressOf(request)).toEqual({
      address: 'https://shop.dev/cart',
      query: 'step=address&utm=x',
    })
    expect(addressOf({ url: 'https://shop.dev/cart', query: '?a=1' }).query).toBe('a=1')
    expect(addressOf({ url: null, query: null })).toEqual({ address: '', query: null })
  })

  test.each([
    ['https://shop.dev/tee?utm=x#reviews', 'https://shop.dev/tee#reviews', 'utm=x'],
    ['https://shop.dev/#/orders?id=4', 'https://shop.dev/#/orders', 'id=4'],
    ['https://shop.dev/in?next=/a?b=1', 'https://shop.dev/in', 'next=/a?b=1'],
  ])('%s falls apart where a browser would split it', (url, address, query) => {
    expect(addressOf({ url, query: null })).toEqual({ address, query })
  })

  test('only the parts that came are shown, cookies by name', () => {
    expect(requestGroups(request)).toEqual([
      { key: 'body', title: 'Body', facts: [{ label: 'lines', value: '2' }] },
      {
        key: 'query',
        title: 'Query',
        facts: [
          { label: 'step', value: 'address' },
          { label: 'utm', value: 'x' },
        ],
      },
      { key: 'headers', title: 'Headers', facts: [{ label: 'host', value: 'shop.dev' }] },
      {
        key: 'cookies',
        title: 'Cookie names',
        facts: [{ label: '', value: 'session, locale' }],
      },
    ])
    expect(
      requestGroups({ ...request, url: '/', headers: null, cookies: null, data: 'a=1' }),
    ).toEqual([{ key: 'body', title: 'Body', facts: [{ label: '', value: 'a=1' }] }])
  })
})
