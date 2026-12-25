import { describe, expect, test } from 'bun:test'
import type { WhiskersHotspot, WhiskersHotspotPullRequest } from '@/integrations/whiskers'
import type { CodebaseMapFacts } from './types'
import {
  codebaseMapView,
  directoryLabel,
  fileIn,
  matchesFilter,
  openFirst,
  openWords,
  parseCodebaseMapSearch,
  placeWords,
  severityTicks,
  severityWords,
  treeUrl,
} from './utils'
import { TICK_HEIGHT, TICKS_HEIGHT } from './values'

const spot = (extra: Partial<WhiskersHotspot> = {}): WhiskersHotspot => ({
  repository: 'acme/web',
  directory: 'src/pay',
  owners: ['@acme/payments'],
  isOwnerKnown: true,
  findings: 7,
  critical: 1,
  high: 2,
  medium: 0,
  low: 4,
  pullRequests: 3,
  lastSeen: new Date(0),
  ...extra,
})

test('the address keeps the filter and the search, and nothing it does not know', () => {
  expect(parseCodebaseMapSearch({ blocking: 1, q: ' pay ' })).toEqual({ blocking: '1', q: 'pay' })
  expect(parseCodebaseMapSearch({ blocking: 'yes', q: '' })).toEqual({})
})

describe('the filter', () => {
  const filter = { isBlockingOnly: false, query: '' }

  test('finds a directory by its path, repository or owner', () => {
    expect(matchesFilter(spot(), { ...filter, query: ' PAYMENTS ' })).toBe(true)
    expect(matchesFilter(spot(), { ...filter, query: 'web src/pay' })).toBe(true)
    expect(matchesFilter(spot(), { ...filter, query: 'tax' })).toBe(false)
  })

  test('leaves the directories where something held a merge', () => {
    const quiet = spot({ critical: 0, high: 0 })
    expect(matchesFilter(quiet, { ...filter, isBlockingOnly: true })).toBe(false)
    expect(matchesFilter(spot({ critical: 0 }), { ...filter, isBlockingOnly: true })).toBe(true)
  })
})

describe('what there is to show', () => {
  const facts: CodebaseMapFacts = {
    shown: 0,
    total: 0,
    isFailed: false,
    reach: 'ready',
    isScoped: false,
  }
  const view = (extra: Partial<CodebaseMapFacts>) => codebaseMapView({ ...facts, ...extra })

  test('tells a map without findings from a scope and a filter without any', () => {
    expect(view({})).toBe('unused')
    expect(view({ isScoped: true })).toBe('empty-scope')
    expect(view({ total: 4 })).toBe('no-matches')
    expect(view({ total: 4, shown: 2 })).toBe('rows')
  })

  test('unknown is not empty, and a map outlives a failed refresh', () => {
    expect(view({ total: undefined })).toBe('loading')
    expect(view({ total: undefined, isFailed: true })).toBe('failed')
    expect(view({ total: 4, shown: 4, isFailed: true })).toBe('rows')
  })

  test('a project without a repository has no map, whatever is loaded', () => {
    expect(view({ reach: 'none', shown: 3, total: 3 })).toBe('no-repository')
    expect(view({ reach: 'failed', total: 3 })).toBe('failed')
  })
})

describe('the ticks', () => {
  test('are one per finding, side by side, the worst first and the tallest', () => {
    const ticks = severityTicks(spot())
    expect(ticks.map(({ severity }) => severity)).toEqual(['critical', 'high', 'low'])
    expect(ticks.flatMap(({ path }) => path.match(/M/g) ?? [])).toHaveLength(7)
    expect(ticks[0]?.path).toBe(`M0.5 ${TICKS_HEIGHT}v-${TICK_HEIGHT.critical}`)
    expect(ticks[1]?.path).toStartWith('M1.5 ')
    expect(ticks[2]?.path).toStartWith('M3.5 ')
    expect(TICK_HEIGHT.critical).toBeGreaterThan(TICK_HEIGHT.high)
  })

  test('say the same in words', () => {
    expect(severityWords(spot())).toBe('1 critical, 2 high, 4 low')
  })
})

describe('a place', () => {
  test('is nobody’s only once the owners were read', () => {
    expect(placeWords(spot(), 'web')).toBe('web\u00a0· @acme/payments')
    expect(placeWords(spot({ owners: [] }), 'web')).toBe('web\u00a0· no owner')
    expect(placeWords(spot({ owners: [], isOwnerKnown: false }), 'web')).toBe('web')
  })

  test('leaves out a repository the scope has said, but never leaves the line empty', () => {
    expect(placeWords(spot(), null)).toBe('@acme/payments')
    expect(placeWords(spot({ owners: [] }), null)).toBe('No owner')
    expect(placeWords(spot({ owners: [], isOwnerKnown: false }), null)).toBe('web')
  })

  test('has a name and an address, the root of the repository too', () => {
    expect([directoryLabel('src/pay'), directoryLabel('.')]).toEqual(['src/pay/', 'Root folder'])
    expect(treeUrl(spot())).toBe('https://github.com/acme/web/tree/HEAD/src/pay')
    expect(treeUrl(spot({ directory: '.' }))).toBe('https://github.com/acme/web/tree/HEAD/')
    expect(treeUrl(spot({ directory: 'C#' }))).toBe('https://github.com/acme/web/tree/HEAD/C%23')
    expect(fileIn('src/pay', 'src/pay/retry.ts')).toBe('retry.ts')
    expect(fileIn('.', 'readme.ts')).toBe('readme.ts')
  })
})

describe('what a directory counted', () => {
  const found = (id: string, isOpen: boolean, severity: 'critical' | 'high' | 'low') => ({
    id,
    file: 'src/pay/a.ts',
    line: 1,
    severity,
    title: id,
    isOpen,
  })
  const pull = (
    number: number,
    ...findings: ReturnType<typeof found>[]
  ): WhiskersHotspotPullRequest => ({
    number,
    title: null,
    state: null,
    reviewId: 'r',
    findings,
  })
  const settled = pull(1, found('a', false, 'critical'))
  const waiting = pull(
    2,
    found('b', false, 'high'),
    found('c', true, 'low'),
    found('d', true, 'high'),
  )

  test('puts what still waits first, the worst of it on top', () => {
    const [first, second] = openFirst([settled, waiting])
    expect(first?.findings.map(({ id }) => id)).toEqual(['d', 'c', 'b'])
    expect(second?.number).toBe(1)
  })

  test('says how much of it that is', () => {
    expect(openWords([settled, waiting])).toBe('2 of 4 findings still open')
    expect(openWords([settled])).toBe('It is settled')
    expect(openWords([settled, settled])).toBe('All 2 are settled')
    expect(openWords([pull(3, found('e', true, 'low'))])).toBe('It is still open')
  })
})
