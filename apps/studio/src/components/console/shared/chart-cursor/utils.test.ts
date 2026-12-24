import { describe, expect, test } from 'bun:test'
import { columnAfter, columnAt } from './utils'

describe('the column under a pointer', () => {
  test('a pointer past either edge stays on the last column it passed', () => {
    expect([columnAt(-0.2, 28), columnAt(0.5, 28), columnAt(1, 28)]).toEqual([0, 14, 27])
    expect(columnAt(0.55, 10)).toBe(5)
  })

  test('a chart without columns has none to read', () => {
    expect(columnAt(0.5, 0)).toBeNull()
    expect(columnAfter(null, 'ArrowLeft', 0)).toBeUndefined()
  })
})

describe('the column a key leads to', () => {
  test('arrows walk back from the newest and stop at both ends', () => {
    expect(columnAfter(null, 'ArrowLeft', 28)).toBe(27)
    expect(columnAfter(27, 'ArrowRight', 28)).toBe(27)
    expect(columnAfter(5, 'ArrowRight', 28)).toBe(6)
    expect(columnAfter(0, 'ArrowLeft', 28)).toBe(0)
    expect([columnAfter(5, 'Home', 28), columnAfter(5, 'End', 28)]).toEqual([0, 27])
  })

  test('Escape lets go of a column, and is the page’s own key while none is read', () => {
    expect(columnAfter(3, 'Escape', 28)).toBeNull()
    expect(columnAfter(null, 'Escape', 28)).toBeUndefined()
  })

  test('every other key stays with the page', () => {
    expect([columnAfter(3, 'j', 28), columnAfter(3, 'Tab', 28)]).toEqual([undefined, undefined])
  })
})
