import { describe, expect, test } from 'bun:test'
import type { WhiskersServicePoint, WhiskersServiceStats } from '@/integrations/whiskers'
import {
  describeServices,
  isAnonymous,
  matchingServices,
  parseServicesSearch,
  readingOf,
  scalesOf,
  servicesNote,
  sortedServices,
  windowSearch,
} from './utils'

const MINUTE = 60_000

const point = (patch: Partial<WhiskersServicePoint>): WhiskersServicePoint => ({
  start: new Date(0),
  requests: 0,
  errors: 0,
  p50Ms: null,
  p95Ms: null,
  logs: 0,
  logErrors: 0,
  ...patch,
})

const service = (
  name: string,
  patch: Partial<WhiskersServiceStats> = {},
): WhiskersServiceStats => ({
  service: name,
  requests: 0,
  errors: 0,
  p50Ms: null,
  p95Ms: null,
  logs: 0,
  logErrors: 0,
  lastSeen: null,
  owner: null,
  repositories: [],
  runs: [],
  points: [],
  ...patch,
})

const names = (services: WhiskersServiceStats[]) => services.map(({ service: name }) => name)

describe('order', () => {
  const services = [
    service('quiet'),
    service('busy', { requests: 900, p95Ms: 20 }),
    service('failing', { requests: 100, errors: 9, p95Ms: 40 }),
    service('noisy', { logs: 50, logErrors: 7 }),
    service('slow', { requests: 5, p95Ms: 2_000 }),
  ]

  test('starts with what failed most, then what logged the most errors, then the busiest', () => {
    expect(names(sortedServices(services))).toEqual(['failing', 'noisy', 'busy', 'slow', 'quiet'])
  })

  test('by load, by latency or by name', () => {
    expect(names(sortedServices(services, 'busiest')).slice(0, 2)).toEqual(['busy', 'failing'])
    expect(names(sortedServices(services, 'slowest')).slice(0, 2)).toEqual(['slow', 'failing'])
    expect(names(sortedServices(services, 'name'))[0]).toBe('busy')
  })
})

test('one scale per column, taken from the highest mark of any service', () => {
  expect(
    scalesOf([
      service('a', { points: [point({ requests: 4, p95Ms: 90 }), point({ logs: 7 })] }),
      service('b', { points: [point({ requests: 9 }), point({ p95Ms: 30, logs: 2 })] }),
    ]),
  ).toEqual({ requests: 9, p95Ms: { top: 90, isCut: false }, logs: 7 })
})

describe('readingOf', () => {
  const columns = { from: 0, stepMs: MINUTE, count: 3 }
  const api = service('api', {
    requests: 60,
    errors: 3,
    p95Ms: 120,
    points: [
      point({ requests: 10, p95Ms: 100 }),
      point({ requests: 20, errors: 3, p95Ms: 400, logs: 5 }),
      point({ requests: 30, p95Ms: 90 }),
    ],
  })

  test('the whole window by its own totals', () => {
    expect(readingOf(api, columns, null)).toMatchObject({
      requests: 60,
      p95Ms: 120,
      lengthMs: 3 * MINUTE,
    })
  })

  test('one column by its own numbers; several have no percentile', () => {
    expect(readingOf(api, columns, { start: 1, end: 1 })).toEqual({
      requests: 20,
      errors: 3,
      p95Ms: 400,
      logs: 5,
      logErrors: 0,
      lengthMs: MINUTE,
    })
    expect(readingOf(api, columns, { start: 1, end: 2 })).toMatchObject({
      requests: 50,
      p95Ms: null,
      lengthMs: 2 * MINUTE,
    })
  })

  test('is said in words, a service without requests by its lines', () => {
    const logger = service('cron', { points: [point({}), point({ logs: 1 }), point({})] })
    expect(describeServices([api, logger], columns, { start: 1, end: 1 })).toBe(
      'api 20/min, 15% failed, p95 400ms; cron 1 line',
    )
  })
})

describe('who is who', () => {
  const production = { environment: 'production', version: '2.1.0', lastSeen: new Date(0) }

  test('a search looks at everything the row says', () => {
    const services = [
      service('checkout', { owner: 'payments', repositories: ['acme/shop'], runs: [production] }),
      service('gateway'),
    ]
    for (const needle of ['CHECK', 'payments', 'acme/', '2.1', 'prod']) {
      expect(names(matchingServices(services, needle))).toEqual(['checkout'])
    }
    expect(matchingServices(services, ' ')).toHaveLength(2)
  })

  test('the hint to name versions is for a scope where nobody does', () => {
    const silent = { environment: null, version: null, lastSeen: new Date(0) }
    expect(isAnonymous([service('a', { runs: [silent] }), service('b')])).toBe(true)
    expect(
      isAnonymous([service('a', { runs: [silent] }), service('b', { runs: [production] })]),
    ).toBe(false)
  })
})

describe('how many', () => {
  const page = (total?: number) => ({
    from: new Date(0),
    to: new Date(0),
    stepMs: MINUTE,
    services: [service('a'), service('b')],
    total,
  })

  test('is said of all, and when some are missing, of how many', () => {
    expect([servicesNote(2, page()), servicesNote(1, page(2))]).toEqual(['2 services', '1 service'])
    expect(servicesNote(2, page(1_800))).toBe('Only the 2 busiest of 1,800 services')
    expect(servicesNote(1, page(1_800))).toBe('1 service among the 2 busiest of 1,800 services')
  })
})

describe('search', () => {
  test('what the URL says is checked, and the default order is left out', () => {
    expect(parseServicesSearch({ sort: 'slowest', environment: ' staging ', range: '7d' })).toEqual(
      {
        sort: 'slowest',
        environment: 'staging',
        range: '7d',
      },
    )
    expect(parseServicesSearch({ sort: 'failing', range: 'nope' })).toEqual({})
    expect(parseServicesSearch({ sort: 'loudest' })).toEqual({})
  })

  test('nothing refused shows through when the router lays the answer over what was typed', () => {
    const typed: Record<string, unknown> = { sort: {}, environment: {}, range: [] }
    expect({ ...typed, ...parseServicesSearch(typed) }).toEqual({})
  })

  test('a link to another page keeps the window on screen, not that page’s own', () => {
    expect(windowSearch({ sort: 'name', q: 'cart' })).toEqual({ range: '24h' })
    expect(windowSearch({ from: 1, to: 2, environment: 'staging' })).toEqual({
      range: '24h',
      from: 1,
      to: 2,
      environment: 'staging',
    })
  })
})
