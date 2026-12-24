import { describe, expect, test } from 'bun:test'
import { nextIndex, rowInPlace, stopsIn } from './utils'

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
  const row = (name: string, { isLink = false, control = null as string | null } = {}) =>
    ({
      matches: () => isLink,
      querySelector: () => control,
      closest: () => `the item of ${name}`,
    }) as unknown as HTMLElement
  const listOf = (...rows: HTMLElement[]) =>
    ({ querySelectorAll: () => rows }) as unknown as HTMLElement
  const named = (value: unknown) => value as HTMLElement

  test('the keys land on a link, on the first of several controls, or on plain text', () => {
    const link = row('a link', { isLink: true, control: 'a control in the link' })
    const note = row('a note', { control: 'its text button' })
    expect(stopsIn(listOf(link, note, row('text')))).toEqual([
      link,
      named('its text button'),
      named('the item of text'),
    ])
  })

  test('focus stays with a row that only lost its button', () => {
    const [first, undone] = [row('first'), row('undone')]
    const place = { held: first, row: undone, index: 0 }
    expect(rowInPlace(listOf(row('new on top'), first, undone), place)).toBe(
      named('the item of undone'),
    )
  })

  test('a row that is gone hands focus to the one in its place, or to the last', () => {
    const [gone, next, link] = [row('gone'), row('next'), row('a link', { isLink: true })]
    const place = { held: gone, row: gone, index: 1 }
    expect(rowInPlace(listOf(link, next), place)).toBe(named('the item of next'))
    expect(rowInPlace(listOf(link), place)).toBe(named('the item of a link'))
    expect(rowInPlace(listOf(), place)).toBeUndefined()
  })
})
