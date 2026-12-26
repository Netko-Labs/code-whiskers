import { describe, expect, test } from 'bun:test'
import {
  applyQuery,
  bandTotals,
  cleanLogSearch,
  isLogSearchFiltered,
  logChips,
  logPatternSearch,
  matchingLines,
  nextLogSearch,
  parseLogSearch,
  parseQueryText,
  suggestViewName,
  wordsOf,
} from './utils'

describe('logPatternSearch', () => {
  const pattern = {
    hash: 'a1',
    projectId: '7',
    service: 'checkout-api',
    pattern: 'payment <id> declined: card <str> expired',
    count: 4,
    firstSeen: new Date(0),
    lastSeen: new Date(0),
    hourly: [],
    samples: [
      {
        timestamp: new Date(0),
        level: 'error',
        message: 'payment pay_81 declined: card "x" expired',
      },
    ],
  }

  test('an inbox item opens on its own lines: service, words, day and project', () => {
    expect(logPatternSearch(pattern)).toEqual({
      service: 'checkout-api',
      q: 'declined: card',
      levels: ['fatal', 'error'],
      range: '24h',
      scope: 'project:7',
    })
  })

  test('the address reads back as the same search', () => {
    const { scope: _scope, ...search } = logPatternSearch(pattern)
    expect(parseLogSearch(search)).toEqual(search)
  })
})

describe('parseLogSearch', () => {
  test('keeps valid filters and drops junk', () => {
    expect(
      parseLogSearch({
        q: ' timeout ',
        levels: ['error', 'LOUD', 'warn'],
        attrs: { 'http.route': '/pay', empty: '', nested: { a: 1 } },
        view: 'patterns',
        environment: 'staging',
        range: '6h',
      }),
    ).toEqual({
      q: 'timeout',
      levels: ['error', 'warn'],
      attrs: { 'http.route': '/pay' },
      view: 'patterns',
      environment: 'staging',
      range: '6h',
    })
  })

  test('legacy tab links become level filters; a comma list is read too', () => {
    expect(parseLogSearch({ tab: 1 }).levels).toEqual(['fatal', 'error'])
    expect(parseLogSearch({ tab: 2 }).levels).toEqual(['warn'])
    expect(parseLogSearch({ levels: 'debug,info' }).levels).toEqual(['info', 'debug'])
  })

  test('a view saved while it was live opens live, because every sliding window is', () => {
    expect(parseLogSearch({ range: '6h', live: true })).toEqual({ range: '6h' })
  })

  test('a numeric search survives the router turning it into a number', () => {
    expect(parseLogSearch({ q: 500 }).q).toBe('500')
  })

  test('nothing refused shows through when the router lays the answer over what was typed', () => {
    const typed: Record<string, unknown> = {
      q: {},
      service: [],
      environment: {},
      levels: {},
      attrs: [1],
      traceId: {},
      view: 1,
    }
    expect({ ...typed, ...parseLogSearch(typed) }).toEqual({})
  })

  test('the level an old link stood for can be taken away again', () => {
    expect(nextLogSearch({ tab: 1, q: 'declined' }, { levels: undefined })).toEqual({
      q: 'declined',
    })
    expect(nextLogSearch({ tab: 1 }, { service: 'api' })).toEqual({
      levels: ['fatal', 'error'],
      service: 'api',
    })
  })

  test('what the rest of the console keeps in the URL outlives a change of filters', () => {
    const next: object = nextLogSearch({ saved: 'v1', service: 'api' }, { service: undefined })
    expect(next).toEqual({ saved: 'v1' })
  })
})

describe('query text', () => {
  test('key:value words become filters; the rest is text', () => {
    expect(
      parseQueryText('service:api level:ERROR http.status_code:500 payment "card declined"'),
    ).toEqual({
      tokens: [
        { kind: 'service', value: 'api' },
        { kind: 'level', value: 'error' },
        { kind: 'attr', key: 'http.status_code', value: '500' },
      ],
      text: 'payment "card declined"',
    })
  })

  test('a phrase in quotes is searched for without them, a quoted word inside a message with', () => {
    expect(parseQueryText('"card declined"').text).toBe('card declined')
    expect(parseQueryText('level:error "card declined"').text).toBe('card declined')
    expect(parseQueryText('user "ada" signed in').text).toBe('user "ada" signed in')
    expect(parseQueryText('"level":"info"').text).toBe('"level":"info"')
  })

  test('URLs and unknown levels stay as text or attributes, never lost', () => {
    expect(parseQueryText('https://x.io/a level:loud trace_id:abc')).toEqual({
      tokens: [
        { kind: 'attr', key: 'level', value: 'loud' },
        { kind: 'trace', value: 'abc' },
      ],
      text: 'https://x.io/a',
    })
  })

  test('quoted values keep their spaces', () => {
    expect(parseQueryText('user.name:"Ada Lovelace"').tokens).toEqual([
      { kind: 'attr', key: 'user.name', value: 'Ada Lovelace' },
    ])
  })

  test('what an exporter calls the service or the environment lands in its own filter', () => {
    expect(
      applyQuery({}, parseQueryText('service.name:api deployment.environment.name:production')),
    ).toEqual({ service: 'api', environment: 'production' })
  })

  test('words narrow the list while they are typed, half a filter never does', () => {
    expect(wordsOf('card declined ')).toBe('card declined')
    expect(wordsOf('declined status:')).toBe('declined')
    expect(wordsOf('declined status:5')).toBe('declined')
    expect(wordsOf('https://x.io/a')).toBe('https://x.io/a')
  })

  test('applying merges levels and attributes into the search', () => {
    const next = applyQuery(
      { levels: ['warn'], attrs: { region: 'eu' }, q: 'old' },
      parseQueryText('level:error region:us tenant:7'),
    )
    expect(next).toEqual({ levels: ['error', 'warn'], attrs: { region: 'us', tenant: '7' } })
  })
})

describe('chips and cleaning', () => {
  test('each chip removes only itself', () => {
    const chips = logChips({ traceId: 't1', attrs: { a: '1', b: '2' } })
    expect(chips.map((chip) => chip.key)).toEqual(['trace', 'attr:a', 'attr:b'])
    expect(chips[1]?.without).toEqual({ attrs: { b: '2' } })
  })

  test('what a control already shows gets no chip; a level finer than the chart does', () => {
    expect(logChips({ service: 'api', levels: ['fatal', 'error'] })).toEqual([])
    expect(logChips({ levels: ['fatal'] })).toMatchObject([{ label: 'level', value: 'fatal' }])
  })

  test('empty values vanish so equal searches compare equal', () => {
    expect(cleanLogSearch({ q: '', levels: [], attrs: {}, service: 'x' })).toEqual({ service: 'x' })
    expect(isLogSearchFiltered({ range: '1h' })).toBe(false)
    expect(isLogSearchFiltered({ environment: 'staging' })).toBe(true)
    expect(isLogSearchFiltered({ attrs: { a: '1' } })).toBe(true)
  })
})

describe('counting the lines a filter lets through', () => {
  const bucket = (error: number, warn: number, info: number) => ({
    start: new Date(0),
    error,
    warn,
    info,
    debug: 0,
  })
  const buckets = [bucket(2, 0, 40), bucket(1, 5, 60)]

  test('totals add up per level', () => {
    expect(bandTotals(buckets)).toEqual({ error: 3, warn: 5, info: 100, debug: 0 })
  })

  test('the levels that are switched off stay counted, but are not in the total', () => {
    expect(matchingLines(buckets)).toBe(108)
    expect(matchingLines(buckets, ['fatal', 'error'])).toBe(3)
    expect(matchingLines(buckets, ['fatal', 'error', 'warn'])).toBe(8)
  })
})

describe('suggestViewName', () => {
  test('names a view after its filters', () => {
    expect(suggestViewName({ service: 'api', levels: ['error'], q: 'timeout' })).toBe(
      'api · error · “timeout”',
    )
    expect(suggestViewName({ levels: ['error'], q: 'timeout' })).toBe('Error · “timeout”')
    expect(suggestViewName({ attrs: { 'http.method': 'GET' } })).toBe('http.method=GET')
    expect(suggestViewName({ range: '1h' })).toBe('All logs')
  })
})
