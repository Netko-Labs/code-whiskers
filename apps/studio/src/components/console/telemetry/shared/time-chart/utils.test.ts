import { describe, expect, test } from 'bun:test'
import {
  isUncounted,
  laneScale,
  moveCursor,
  readoutPlace,
  spanOf,
  timeTicks,
  windowOf,
} from './utils'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const local = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime()

test('nothing counted is believed once it answers what is asked now', () => {
  const none = { isNone: true, isPlaceholderData: false, reach: 'ready' } as const
  expect(isUncounted(none)).toBe(false)
  expect(isUncounted({ ...none, isPlaceholderData: true })).toBe(true)
  expect(isUncounted({ ...none, reach: 'resolving' })).toBe(true)
  expect(isUncounted({ isNone: false, isPlaceholderData: true, reach: 'ready' })).toBe(false)
})

describe('reading a column', () => {
  test('arrows start from the newest column and leave other keys to the page', () => {
    const idle = { active: null, anchor: null }
    const press = (key: string, isExtending = false) =>
      moveCursor(idle, { key, isExtending, count: 10 })
    expect(press('ArrowLeft')).toEqual({ active: 9, anchor: null })
    expect(press('Home')).toEqual({ active: 0, anchor: null })
    expect(press('j')).toBeUndefined()
    expect(press('Escape')).toBeUndefined()
  })
})

describe('selecting a range', () => {
  test('shift extends from where the cursor stood, in either direction', () => {
    const at = { active: 5, anchor: null }
    const left = moveCursor(at, { key: 'ArrowLeft', isExtending: true, count: 10 })
    expect(left && spanOf(left)).toEqual({ start: 4, end: 5 })
    const back = left && moveCursor(left, { key: 'ArrowRight', isExtending: true, count: 10 })
    expect(back && spanOf(back)).toEqual({ start: 5, end: 5 })
    const plain = left && moveCursor(left, { key: 'ArrowLeft', isExtending: false, count: 10 })
    expect(plain && spanOf(plain)).toBeNull()
  })

  test('covers whole columns, and the one still filling only up to now', () => {
    const columns = { from: 0, stepMs: MINUTE, count: 60 }
    expect(windowOf(columns, { start: 2, end: 4 }, HOUR)).toEqual({
      from: 2 * MINUTE,
      to: 5 * MINUTE,
    })
    expect(windowOf(columns, { start: 59, end: 59 }, HOUR - 20_000)).toEqual({
      from: 59 * MINUTE,
      to: HOUR - 20_000,
    })
  })
})

describe('timeTicks', () => {
  const labels = (from: number, to: number) =>
    timeTicks({ from, stepMs: (to - from) / 60, count: 60 }).map((tick) => tick.label)

  test('an hour is labelled on the ten minutes, whenever it began', () => {
    expect(labels(local(23, 21, 42), local(23, 22, 42))).toEqual([
      '21:50',
      '22:00',
      '22:10',
      '22:20',
      '22:30',
    ])
  })

  test('a day names the date at midnight, a week only dates', () => {
    expect(labels(local(22, 21, 30), local(23, 21, 30))).toEqual([
      'Dec 23',
      '04:00',
      '08:00',
      '12:00',
      '16:00',
      '20:00',
    ])
    expect(labels(local(16, 10), local(23, 10))[0]).toBe('Dec 17')
    expect(labels(local(16, 10), local(23, 10)).length).toBeLessThanOrEqual(7)
  })

  test('a phone cuts no label, whatever the time of day', () => {
    const plot = 390 - 2 * 16
    const character = 6
    const days = (length: number, minute: number) => ({
      from: local(23, 0, minute) - length * 24 * HOUR,
      stepMs: length * 24 * MINUTE,
      count: 60,
    })
    for (let minute = 0; minute < 24 * 60; minute += 5) {
      for (const columns of [days(1, minute), days(7, minute)]) {
        const last = timeTicks(columns)
          .filter((tick) => !tick.isWideOnly)
          .at(-1)
        const end = last ? last.position * plot + last.label.length * character : 0
        expect(end).toBeLessThanOrEqual(plot + 1)
      }
    }
  })

  test('nothing to label without a window', () => {
    expect(timeTicks({ from: 0, stepMs: 0, count: 0 })).toEqual([])
  })
})

describe('the scale of a lane', () => {
  const usual = [80, 90, 95, 100, 100, 105, 110, 120, 120, 130]

  test('reaches the tallest mark, however uneven they are', () => {
    expect(laneScale([...usual, 300])).toEqual({ top: 300, isCut: false })
    expect(laneScale([])).toEqual({ top: 0, isCut: false })
  })

  test('one hour that dwarfs the rest is cut, and the rest keep their shape', () => {
    const { top, isCut } = laneScale([...usual, 48_000])
    expect(isCut).toBe(true)
    expect(top).toBeGreaterThan(130)
    expect(top).toBeLessThan(300)
  })

  test('a handful of marks has no usual height; empty columns do not count as low ones', () => {
    expect(laneScale([100, 48_000])).toEqual({ top: 48_000, isCut: false })
    expect(laneScale([...Array.from({ length: 20 }, () => 0), 100, 48_000]).isCut).toBe(false)
  })
})

describe('where the readout stands', () => {
  const columns = { from: 0, stepMs: MINUTE, count: 60 }

  test('after early columns and before late ones, clear of all that are selected', () => {
    expect(readoutPlace(columns, { start: 3, end: 5 })).toHaveProperty('left')
    const late = readoutPlace(columns, { start: 45, end: 58 })
    expect(late).toHaveProperty('right', expect.stringContaining(`* ${15 / 60} +`))
  })
})
