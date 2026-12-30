import type { Cell, Grid, Push, PushState, Spot, Wall } from '../types'
import { SNIPPETS } from '../values'
import { newFace } from './face-motion'

/** Around a push, which is two tiles wide: beside it first, then above and below. */
const NEIGHBORS = [
  [-1, 0],
  [2, 0],
  [0, -1],
  [1, -1],
  [0, 1],
  [1, 1],
] as const
/** The wall as it is first seen: in the middle of its work, so a still picture tells the story. */
const FIRST_STATES: PushState[] = [
  'marked',
  'reading',
  'new',
  'marked',
  'reading',
  'new',
  'reading',
  'new',
]
const TRIES = 90
const NO_SPOT = 20

const keyOf = (column: number, row: number) => `${column} ${row}`

export const cellAt = (wall: Pick<Wall, 'cellAt'>, column: number, row: number) =>
  wall.cellAt.get(keyOf(column, row))

const isOpen = (cell: Cell | undefined): cell is Cell => !!cell && !cell.push && !cell.flip
const isFree = (cell: Cell) => isOpen(cell) && !cell.gladUntil

export const cellsAround = (wall: Wall, { column, row }: Pick<Push, 'column' | 'row'>): Cell[] =>
  NEIGHBORS.flatMap(([x, y]) => cellAt(wall, column + x, row + y) ?? [])

export const freeReaders = (wall: Wall, push: Push, most = 2): Cell[] =>
  cellsAround(wall, push)
    .filter((cell) => isFree(cell) && (!cell.reads || cell.reads === push))
    .slice(0, most)

export const readersOf = (wall: Wall, push: Push): Cell[] =>
  wall.cells.filter((cell) => cell.reads === push)

export const tilesOf = (wall: Wall, { column, row }: Push): Cell[] =>
  [cellAt(wall, column, row), cellAt(wall, column + 1, row)].flatMap((cell) => cell ?? [])

const closenessOf = (cell: Cell, push: Push) => {
  const rows = Math.abs(push.row - cell.row)
  const columns = Math.max(0, Math.abs(push.column - cell.column) - 1)
  if (rows + columns === 0) return 9
  if (rows === 1 && columns === 0) return 7
  return rows + columns === 1 ? 3 : 2 / (rows * 1.3 + columns)
}

/** Two tiles side by side that nobody needs, as far from the other pushes as there are. */
export function findSpot(wall: Wall, jitter: (cell: Cell) => number): Spot | null {
  let best: (Spot & { cost: number }) | null = null
  for (const cell of wall.cells) {
    const next = cellAt(wall, cell.column + 1, cell.row)
    if (!isOpen(cell) || !isOpen(next) || cell.reads || next.reads) continue
    if (!cellsAround(wall, cell).some(isOpen)) continue
    const closeness = wall.pushes.reduce((sum, push) => sum + closenessOf(cell, push), 0)
    const beside = [
      cellAt(wall, cell.column - 1, cell.row),
      cellAt(wall, cell.column + 2, cell.row),
    ]
    const readers = beside.filter((other) => other && isFree(other)).length
    const cost = closeness - readers * 0.9 + jitter(cell)
    if (!best || cost < best.cost) best = { cell, next, closeness, cost }
  }
  return best
}

/** The next snippet that is not on the wall already. */
export function nextPush(wall: Wall, { column, row }: Cell): Push {
  const isShown = (file: string) => wall.pushes.some((push) => push.file === file)
  const upcoming = SNIPPETS.map((_, i) => SNIPPETS[(wall.turn + i) % SNIPPETS.length] as Push)
  const index = Math.max(
    0,
    upcoming.findIndex(({ file }) => !isShown(file)),
  )
  wall.turn += index + 1
  return {
    ...(upcoming[index] as Push),
    column,
    row,
    state: 'new',
    age: 0,
    read: 0,
    ring: 0,
    fixed: 0,
    isHurried: false,
  }
}

const place = (wall: Wall, { cell, next }: Spot): Push => {
  const push = nextPush(wall, cell)
  wall.pushes.push(push)
  cell.push = push
  next.push = push
  return push
}

const clearWall = (wall: Wall) => {
  for (const cell of wall.cells) cell.push = null
  wall.pushes = []
  wall.turn = 0
}

const tryLayout = (wall: Wall, seed: number) => {
  const spots: Spot[] = []
  let cost = 0
  while (spots.length < wall.spots) {
    const spot = findSpot(
      wall,
      ({ column, row }) => ((column * 7 + row * 13 + seed * (column * 3 + row * 5 + 1)) % 17) / 4,
    )
    if (!spot) {
      cost += NO_SPOT
      break
    }
    cost += spot.closeness
    spots.push(spot)
    place(wall, spot)
  }
  clearWall(wall)
  return { spots, cost }
}

const startAs = (wall: Wall, push: Push, state: PushState, index: number) => {
  push.age = -index * 0.9
  const readers = state === 'new' ? [] : freeReaders(wall, push)
  if (!readers.length) return
  push.state = state === 'marked' && !push.flaw ? 'reading' : state
  if (push.state === 'reading') push.read = 0.55 + (index % 3) * 0.1
  if (push.state === 'marked') {
    push.read = 1
    push.ring = 1
  }
  for (const cell of readers) cell.reads = push
}

/** The first pushes, spread out, and read from the top so a ringed bug stands where eyes land. */
export function fillWall(wall: Wall) {
  const layouts = Array.from({ length: TRIES }, (_, seed) => tryLayout(wall, seed))
  const { spots } = layouts.reduce((best, layout) => (layout.cost < best.cost ? layout : best))
  spots
    .sort((a, b) => a.cell.row - b.cell.row || a.cell.column - b.cell.column)
    .map((spot) => place(wall, spot))
    .forEach((push, index) => {
      startAs(wall, push, FIRST_STATES[index] ?? 'new', index)
    })
}

const isInBox = ({ box }: Grid, column: number, row: number) =>
  column >= box.column &&
  column < box.column + box.columns &&
  row >= box.row &&
  row < box.row + box.rows

export function newCells(grid: Grid, { xAt, yAt }: Pick<Wall, 'xAt' | 'yAt'>): Cell[] {
  const places = Array.from({ length: grid.columns * grid.rows }, (_, index) => ({
    column: index % grid.columns,
    row: Math.floor(index / grid.columns),
  }))
  return places
    .filter(({ column, row }) => !isInBox(grid, column, row))
    .map(({ column, row }) => {
      const isSleeper = (column * 5 + row * 7) % 11 === 6
      return {
        column,
        row,
        x: xAt(column),
        y: yAt(row),
        width: xAt(column + 1) - xAt(column),
        height: yAt(row + 1) - yAt(row),
        face: newFace(isSleeper ? 'sleeping' : 'idle'),
        push: null,
        reads: null,
        lean: [0, 0],
        heat: 0,
        flip: null,
        gladUntil: 0,
        awakeUntil: 0,
        isSleeper,
      }
    })
}

/** Half the wall stays faces. */
const spotsFor = (cells: Cell[], most: number, byKey: Wall['cellAt']) => {
  const hasPair = cells.some(({ column, row }) => byKey.has(keyOf(column + 1, row)))
  return Math.max(hasPair ? 1 : 0, Math.min(most, Math.round(cells.length * 0.19)))
}

export function newWall({
  mostPushes,
  ...layout
}: Pick<Wall, 'grid' | 'type' | 'xAt' | 'yAt'> & { mostPushes: number }): Wall {
  const cells = newCells(layout.grid, layout)
  const byKey = new Map(cells.map((cell) => [keyOf(cell.column, cell.row), cell]))
  const wall: Wall = {
    ...layout,
    cells,
    cellAt: byKey,
    pushes: [],
    spots: spotsFor(cells, mostPushes, byKey),
    turn: 0,
    hovered: null,
    isPaused: false,
  }
  fillWall(wall)
  return wall
}
