import { expect, test } from 'bun:test'
import { gridOf, isPhone } from './grid'

const WINDOWS = [
  [320, 568],
  [390, 780],
  [844, 390],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [2560, 1440],
] as const

test('the box has whole tiles of its own, inside the wall and high enough for what it says', () => {
  for (const [width, height] of WINDOWS) {
    const boxHeight = 380
    const { columns, rows, cellHeight, box } = gridOf({ width, height, boxHeight })
    expect(box.column + box.columns).toBeLessThanOrEqual(columns)
    expect(box.row + box.rows).toBeLessThanOrEqual(rows)
    expect(box.rows * cellHeight).toBeGreaterThanOrEqual(boxHeight - 1)
  }
})

test('on a phone the box is as wide as the screen and stands at its bottom', () => {
  const { columns, rows, box } = gridOf({ width: 390, height: 780, boxHeight: 380 })
  expect(isPhone(390)).toBe(true)
  expect([box.column, box.columns, box.row + box.rows]).toEqual([0, columns, rows])
})
