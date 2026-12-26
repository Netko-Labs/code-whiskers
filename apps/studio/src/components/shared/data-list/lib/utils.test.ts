import { describe, expect, test } from 'bun:test'
import {
  addressesFrom,
  entryOf,
  historyKey,
  isFocusIn,
  isOpenRow,
  nextIndex,
  noteVisit,
  rowAt,
  rowInPlace,
  stopBelow,
  stopsIn,
} from './utils'
import { ADDRESSES_KEPT, LONGEST_HISTORY } from './values'

describe('nextIndex', () => {
  test('steps and clamps at both ends', () => {
    expect(nextIndex(0, 1, 3)).toBe(1)
    expect(nextIndex(2, 1, 3)).toBe(2)
    expect(nextIndex(0, -1, 3)).toBe(0)
  })

  test('jumps to the edges', () => {
    expect(nextIndex(1, 'first', 3)).toBe(0)
    expect(nextIndex(1, 'last', 3)).toBe(2)
  })

  test('enters from outside the list at the matching end', () => {
    expect(nextIndex(-1, 1, 3)).toBe(0)
    expect(nextIndex(-1, -1, 3)).toBe(2)
  })

  test('an empty list has nowhere to go', () => {
    expect(nextIndex(0, 1, 0)).toBe(-1)
  })
})

describe('rows on the page', () => {
  const row = (name: string, { isLink = false, controls = [] as HTMLElement[] } = {}) =>
    ({
      matches: () => isLink,
      querySelectorAll: () => controls,
      closest: () => `the item of ${name}`,
    }) as unknown as HTMLElement
  const control = (isDrawn = true) => ({ checkVisibility: () => isDrawn }) as unknown as HTMLElement
  const listOf = (...rows: HTMLElement[]) =>
    ({ querySelectorAll: () => rows }) as unknown as HTMLElement
  const named = (value: unknown) => value as HTMLElement

  test('the keys land on a link, on the first of several controls, or on plain text', () => {
    const link = row('a link', { isLink: true, controls: [control()] })
    const button = control()
    const note = row('a note', { controls: [button, control()] })
    const stops = stopsIn(listOf(link, note, row('text')))
    expect(stops[0]).toBe(link)
    expect(stops[1]).toBe(button)
    expect(stops[2]).toBe(named('the item of text'))
  })

  test('a control only another width draws is no place for the keys', () => {
    const drawn = control()
    const folded = row('a repository', { controls: [control(false), drawn] })
    expect(stopsIn(listOf(folded))[0]).toBe(drawn)
    const bare = row('nothing drawn', { controls: [control(false)] })
    expect(stopsIn(listOf(bare))[0]).toBe(named('the item of nothing drawn'))
  })

  test('with the focus on another control of a row the keys go on from that row', () => {
    const switchBesideLink = {}
    const item = { contains: (held: unknown) => held === switchBesideLink }
    const isInside = (selector: string) =>
      isFocusIn({
        closest: (asked: string) => (asked.split(', ').includes(selector) ? item : null),
        contains: () => false,
      } as unknown as HTMLElement)
    Object.assign(globalThis, { document: { activeElement: switchBesideLink } })
    try {
      expect(isInside('[role="listitem"]')).toBe(true)
      expect(isInside('tr')).toBe(true)
      expect(isInside('section')).toBe(false)
    } finally {
      Reflect.deleteProperty(globalThis, 'document')
    }
  })

  test('focus stays with a row that only lost its button', () => {
    const [first, undone] = [row('first'), row('undone')]
    const place = { held: first, rows: [undone, first], index: 0 }
    expect(rowInPlace(listOf(row('new on top'), first, undone), place)).toBe(
      named('the item of undone'),
    )
  })

  test('a row that is gone hands focus to the next one down, or up when it was the last', () => {
    const [gone, next, link] = [row('gone'), row('next'), row('a link', { isLink: true })]
    const place = { held: gone, rows: [link, gone, next], index: 1 }
    expect(rowInPlace(listOf(link, next), place)).toBe(named('the item of next'))
    expect(rowInPlace(listOf(row('new on top'), link, next), place)).toBe(named('the item of next'))
    expect(rowInPlace(listOf(link), place)).toBe(named('the item of a link'))
    expect(rowInPlace(listOf(), place)).toBeUndefined()
  })

  test('the keys go into a list at its tab stop, and back to where it was left', () => {
    const link = (name: string, tabIndex = -1) =>
      Object.assign(row(name, { isLink: true }), { tabIndex })
    const [first, chosen, third] = [link('first'), link('chosen', 0), link('third')]
    expect(entryOf(listOf(first, chosen, third), null)).toBe(chosen)
    const place = { held: third, rows: [first, chosen, third], index: 2 }
    expect(entryOf(listOf(first, chosen, third), place)).toBe(third)
    expect(entryOf(listOf(first, chosen), place)).toBe(chosen)
    expect(entryOf(listOf(), null)).toBeUndefined()
  })

  test('after another search the keys start at the next match, not at an old number', () => {
    const link = (name: string) => row(name, { isLink: true })
    const [above, left, below, last] = [link('above'), link('left'), link('below'), link('last')]
    const place = { held: left, rows: [above, left, below, last], index: 1 }
    expect(entryOf(listOf(below, last), place)).toBe(below)
    expect(entryOf(listOf(link('new'), above), place)).toBe(above)
  })

  test('with the last page loaded the keys go on at its first row', () => {
    const link = (name: string) => row(name, { isLink: true })
    const [first, last, loaded] = [link('first'), link('last'), link('loaded')]
    expect(stopBelow(listOf(first, last, loaded), last)).toBe(loaded)
    expect(stopBelow(listOf(first, last), last)).toBeUndefined()
    expect(stopBelow(listOf(first, loaded), last)).toBeUndefined()
  })

  describe('Back', () => {
    const to = (address: string, hasFocus = false) =>
      Object.assign(row(address, { isLink: true }), {
        getAttribute: () => address,
        closest: () => ({ contains: () => hasFocus }),
      })
    const leftAt = (...rows: HTMLElement[]) => {
      Object.assign(globalThis, { document: { activeElement: {} } })
      try {
        return addressesFrom(listOf(...rows))
      } finally {
        Reflect.deleteProperty(globalThis, 'document')
      }
    }
    const [one, two, three, four] = [to('/1'), to('/2'), to('/3', true), to('/4')]

    test('finds the row by what it opens, wherever it stands now', () => {
      const addresses = leftAt(one, two, three, four)
      expect(rowAt(listOf(to('/new'), four, three, one), addresses)).toBe(three)
      expect(rowAt(listOf(to('/new')), addresses)).toBeUndefined()
    })

    test('goes to what took the place of a row that was dealt with on its own page', () => {
      const addresses = leftAt(one, two, three, four)
      expect(rowAt(listOf(to('/new'), one, two, four), addresses)).toBe(four)
      expect(rowAt(listOf(one, two), addresses)).toBe(two)
    })

    test('has nothing to go by where the focus was on no link', () => {
      expect(leftAt(one, two)).toEqual([])
    })

    test('keeps no more of a long list than may be dealt with meanwhile', () => {
      const rest = Array.from({ length: 300 }, (_, index) => to(`/${index + 10}`))
      expect(leftAt(one, three, ...rest)).toHaveLength(ADDRESSES_KEPT)
    })
  })

  test('a row is open when it, or the link in it, is marked so', () => {
    const marked = { matches: () => false, querySelector: () => ({}) } as unknown as HTMLElement
    const plain = { matches: () => false, querySelector: () => null } as unknown as HTMLElement
    const link = { matches: () => true, querySelector: () => null } as unknown as HTMLElement
    expect([marked, link, plain].map(isOpenRow)).toEqual([true, true, false])
  })
})

describe('historyKey', () => {
  test('is the entry’s own, and nothing to go by without the router', () => {
    expect(historyKey(JSON.parse('{"__TSR_key":"k1"}'))).toBe('k1')
    expect([historyKey(null), historyKey({}), historyKey('k1')]).toEqual(['', '', ''])
  })
})

describe('noteVisit', () => {
  test('forgets the oldest visit, and not one that was just used again', () => {
    const visits = new Map<string, string>()
    for (let visit = 0; visit < LONGEST_HISTORY; visit += 1) {
      noteVisit(visits, `visit-${visit}`, `/console/issues/${visit}`)
    }
    noteVisit(visits, 'visit-0', '/console/issues/another')
    noteVisit(visits, 'new', '/console/issues/new')
    expect(visits.size).toBe(LONGEST_HISTORY)
    expect(visits.get('visit-0')).toBe('/console/issues/another')
    expect(visits.has('visit-1')).toBe(false)
    expect(visits.has('visit-2')).toBe(true)
  })
})
