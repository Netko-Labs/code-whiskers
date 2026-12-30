import type { Point } from '@code-whiskers/ui/brand'
import { CODE_FONT, FLIP_SECONDS, NOTE_FONT, WORRY_MS } from '../constants'
import type { Cell, Crowd, CrowdInput, CrowdNews, Wall } from '../types'
import { newClock } from './clock'
import { codeTypeOf } from './code-paint'
import { blink, newFace, poke, share, stepFace, stepToward } from './face-motion'
import { boxColumnsOf, columnsOf, gridOf, isPhone } from './grid'
import { lookAt, readingPoint } from './look'
import { followPointer, watchButton, watchSize } from './pointer'
import { arrive, hurry, isHot, leanOf, moodOf, stepPush } from './review'
import { newWall } from './wall'
import { paintWall } from './wall-paint'

const HEAT_SECONDS = 0.32
const AWAKE_MS = 3500
const REST: Point = [0, 0]

const layWall = (
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  box: HTMLElement,
): Wall => {
  // What the last layout left in the page may hold a scrollbar open that this one does not need
  canvas.style.height = '0'
  box.style.cssText = 'translate:none;top:0;bottom:auto;height:auto'
  const { clientWidth: width, clientHeight } = document.documentElement
  box.style.width = `${(boxColumnsOf(width) * width) / columnsOf(width)}px`
  const boxHeight = box.offsetHeight
  const height = Math.max(clientHeight, boxHeight)
  const grid = gridOf({ width, height, boxHeight })

  const density = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(width * density)
  canvas.height = Math.round(height * density)
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  context.setTransform(density, 0, 0, density, 0, 0)

  const xAt = (column: number) => Math.round(column * grid.cellWidth * density) / density
  const yAt = (row: number) => Math.round(row * grid.cellHeight * density) / density
  const [left, top] = [xAt(grid.box.column), yAt(grid.box.row)]
  box.style.cssText = [
    'translate:none;right:auto;bottom:auto',
    `left:${left}px;top:${top}px`,
    `width:${xAt(grid.box.column + grid.box.columns) - left}px`,
    `height:${yAt(grid.box.row + grid.box.rows) - top}px`,
  ].join(';')

  const type = codeTypeOf(context, grid.cellWidth)
  return newWall({ grid, type, xAt, yAt, mostPushes: isPhone(width) ? 2 : 8 })
}

/** Draws and runs the crowd on `canvas`, and puts `box` on its tiles. */
export function startCrowd({ canvas, box, isStill, news: firstNews }: CrowdInput): Crowd | null {
  const context = canvas.getContext('2d', { alpha: false })
  const button = box.querySelector('button')
  if (!context || !button) return null

  let news = firstNews
  let isWorried = news.hasFailed
  let isCalled = false
  let pointer: Point | null = null
  let pointedCell: Cell | null = null
  let wall = layWall(context, canvas, box)

  const buttonPoint = (): Point => {
    const { left, top, width, height } = button.getBoundingClientRect()
    return [left + window.scrollX + width / 2, top + window.scrollY + height / 2]
  }

  const moodNow = (cell: Cell, now: number) => {
    if (news.isLeaving) return 'approved'
    if (isWorried) return 'blocker'
    const mood = moodOf(cell, now)
    return isCalled && mood === 'sleeping' ? 'idle' : mood
  }

  const lookNow = (cell: Cell, target: Point | null): Point => {
    if (target) return lookAt(wall, cell, target, 0.4)
    if (cell.reads && !wall.isPaused) {
      return lookAt(wall, cell, readingPoint(wall, cell.reads), 0.35)
    }
    return pointer && cell.face.mood !== 'sleeping' ? lookAt(wall, cell, pointer, 0.7) : REST
  }

  const stepFlip = (cell: Cell, seconds: number): boolean => {
    const { flip } = cell
    if (!flip) return false
    flip.progress += seconds / FLIP_SECONDS
    if (flip.progress >= 0.5 && !flip.isTurned) {
      flip.isTurned = true
      flip.onTurned()
    }
    if (flip.progress >= 1) cell.flip = null
    return true
  }

  const stepCell = (cell: Cell, seconds: number, now: number, target: Point | null): boolean => {
    const isFlipping = stepFlip(cell, seconds)
    if (cell.push) return isFlipping
    if (cell.gladUntil <= now) cell.gladUntil = 0
    const reads = wall.isPaused ? null : cell.reads
    const isFaceMoving = stepFace(cell.face, seconds, moodNow(cell, now), lookNow(cell, target))
    const wantedLean = reads ? leanOf(cell, reads) : REST
    const [lean, isLeaning] = stepToward(cell.lean, wantedLean, share(seconds, 10))
    cell.lean = lean
    const wantedHeat = reads && isHot(cell) ? 1 : 0
    const isHeating = cell.heat !== wantedHeat
    const change = seconds / HEAT_SECONDS
    cell.heat = wantedHeat ? Math.min(1, cell.heat + change) : Math.max(0, cell.heat - change)
    return isFlipping || isFaceMoving || isLeaning || isHeating
  }

  const clock = newClock(isStill, (seconds, now) => {
    const target = isCalled ? buttonPoint() : null
    const moves = [
      ...wall.pushes.map((push) => stepPush(wall, push, seconds, clock)),
      ...wall.cells.map((cell) => stepCell(cell, seconds, now, target)),
    ]
    const isMoving = moves.includes(true)
    if (isMoving) paintWall(context, wall)
    return isMoving
  })

  /** Everybody at once where they belong: the first picture, and the only one without motion. */
  const settle = () => {
    wall.isPaused = news.isLeaving || isWorried
    const now = performance.now()
    for (const cell of wall.cells) {
      const reads = wall.isPaused ? null : cell.reads
      cell.face = newFace(moodNow(cell, now), lookNow(cell, null))
      cell.lean = reads ? leanOf(cell, reads) : REST
      cell.heat = reads && isHot(cell) ? 1 : 0
    }
    paintWall(context, wall)
    clock.run()
  }

  const layAgain = () => {
    pointedCell = null
    wall = layWall(context, canvas, box)
    settle()
  }

  const pokeAll = (force: number) => {
    if (!isStill) for (const { face } of wall.cells) poke(face, force)
  }

  const pointAt = (point: Point | null) => {
    pointer = point
    const cell = point
      ? wall.cells.find(
          ({ x, y, width, height }) =>
            point[0] >= x && point[0] < x + width && point[1] >= y && point[1] < y + height,
        )
      : undefined
    if (cell !== (pointedCell ?? undefined)) {
      pointedCell = cell ?? null
      wall.hovered = cell && !cell.flip ? cell.push : null
      if (wall.hovered) hurry(wall, wall.hovered)
      else if (cell) {
        poke(cell.face, 1)
        cell.awakeUntil = performance.now() + AWAKE_MS
        clock.later(AWAKE_MS + 20, () => {})
      }
    }
    clock.run()
  }

  const blinkOn = () => {
    for (let i = 0; i < 2; i++) {
      const cell = wall.cells[Math.floor(Math.random() * wall.cells.length)]
      if (cell) blink(cell.face)
    }
    clock.later(1300 + Math.random() * 1500, blinkOn)
  }

  const calmDown = () => {
    isWorried = false
    wall.isPaused = news.isLeaving
    arrive(wall, clock)
  }

  const cleanups = [
    watchSize(layAgain),
    ...(isStill
      ? []
      : [
          followPointer(pointAt),
          watchButton(button, (called) => {
            isCalled = called
            if (called) pokeAll(0.4)
            clock.run()
          }),
        ]),
  ]
  settle()
  if (!isStill) {
    blinkOn()
    if (isWorried) clock.later(WORRY_MS, calmDown)
  }

  let isStopped = false
  // The first paint may come before the fonts: their widths decide the size of the code
  void Promise.all([
    document.fonts.load(`500 14px ${CODE_FONT}`),
    document.fonts.load(`600 14px ${NOTE_FONT}`),
  ]).then(() => {
    if (!isStopped) layAgain()
  })

  return {
    tell: (next: CrowdNews) => {
      const hasJustFailed = next.hasFailed && !news.hasFailed
      if (next.isLeaving && !news.isLeaving) pokeAll(0.9)
      news = next
      isWorried = news.hasFailed && (isWorried || hasJustFailed)
      wall.isPaused = news.isLeaving || isWorried
      if (hasJustFailed && !isStill) clock.later(WORRY_MS, calmDown)
      // What went wrong can take more lines than the box had tiles for
      if (isStill || box.scrollHeight > box.clientHeight) layAgain()
      else clock.run()
    },
    stop: () => {
      isStopped = true
      clock.stop()
      for (const cleanup of cleanups) cleanup()
    },
  }
}
