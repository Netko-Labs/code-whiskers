import { describe, expect, test } from 'bun:test'
import type { PointerEvent } from 'react'
import { besideColumn, columnAfter, columnAt, columnTrack } from './utils'

describe('the column under a pointer', () => {
  test('a pointer past either edge stays on the last column it passed', () => {
    expect([columnAt(-0.2, 28), columnAt(0.5, 28), columnAt(1, 28)]).toEqual([0, 14, 27])
    expect(columnAt(0.55, 10)).toBe(5)
  })

  test('a finger reads the one it lands on, a mouse those it passes', () => {
    const read: (number | null)[] = []
    const track = columnTrack(4, (column) => read.push(column))
    const at = (clientX: number) =>
      ({
        clientX,
        currentTarget: { getBoundingClientRect: () => ({ left: 100, width: 200 }) },
      }) as unknown as PointerEvent<HTMLElement>
    track.onPointerDown(at(290))
    track.onPointerMove(at(110))
    expect(read).toEqual([3, 0])
  })

  test('its readout stands on the side that has room', () => {
    expect(besideColumn(0.2).transform).toBe('translateX(16px)')
    expect(besideColumn(0.8).transform).toBe('translateX(calc(-100% - 16px))')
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
