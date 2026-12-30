import { expect, test } from 'bun:test'
import type { Clock, Wall } from '../types'
import { gridOf } from './grid'
import { hurry, moodOf, stepPush } from './review'
import { newWall, readersOf, tilesOf } from './wall'

const wallFor = (width: number, height: number, mostPushes = 8): Wall => {
  const grid = gridOf({ width, height, boxHeight: 380 })
  return newWall({
    grid,
    type: { pad: 16, size: 15, charWidth: 9, lineHeight: 24 },
    xAt: (column) => column * grid.cellWidth,
    yAt: (row) => row * grid.cellHeight,
    mostPushes,
  })
}

const STILL_CLOCK: Clock = { run: () => {}, later: () => {}, stop: () => {} }

const stepUntil = (wall: Wall, isDone: () => boolean) => {
  for (let i = 0; i < 6000 && !isDone(); i++) {
    for (const push of wall.pushes) stepPush(wall, push, 1 / 60, STILL_CLOCK)
  }
  expect(isDone()).toBe(true)
}

test('the first picture shows a found bug with a mouse that found it, on any screen', () => {
  for (const [width, height, most] of [
    [390, 780, 2],
    [1280, 800, 8],
    [1440, 900, 8],
    [2560, 1440, 8],
  ] as const) {
    const wall = wallFor(width, height, most)
    const marked = wall.pushes.filter(({ state }) => state === 'marked')
    expect(marked.length, `${width}×${height}`).toBeGreaterThan(0)
    for (const push of marked) {
      const moods = readersOf(wall, push).map((cell) => moodOf(cell, 0))
      expect(moods, `${width}×${height}`).toContain('found')
    }
  }
})

test('pushes never share a tile, and no mouse reads from under one', () => {
  for (let width = 320; width <= 2560; width += 80) {
    for (let height = 480; height <= 1440; height += 80) {
      const wall = wallFor(width, height, width < 700 ? 2 : 8)
      const tiles = wall.pushes.flatMap((push) => tilesOf(wall, push))
      expect(tiles).toHaveLength(wall.pushes.length * 2)
      expect(new Set(tiles).size).toBe(tiles.length)
      expect(tiles.filter(({ reads }) => reads).length, `${width}×${height}`).toBe(0)
      const unread = wall.pushes.filter(
        (push) => push.state !== 'new' && !readersOf(wall, push).length,
      )
      expect(unread.length, `${width}×${height}`).toBe(0)
    }
  }
})

test('a push is read, its bug ringed and fixed, and then it leaves the wall', () => {
  const wall = wallFor(1440, 900)
  const push = wall.pushes.find(({ flaw, state }) => flaw && state !== 'marked')
  if (!push) throw new Error('No push with a bug still ahead')
  hurry(wall, push)
  stepUntil(wall, () => push.state === 'marked')
  stepUntil(wall, () => push.fixed === 1)
  stepUntil(wall, () => push.state === 'gone')
  expect(wall.pushes).not.toContain(push)
  expect(readersOf(wall, push)).toEqual([])
})
