import { BOX_WIDTH, PHONE_COLUMNS, PHONE_WIDTH, TILE_WIDTH } from '../constants'
import type { Grid, GridInput } from '../types'

export const isPhone = (width: number) => width < PHONE_WIDTH

export const columnsOf = (width: number) =>
  isPhone(width) ? PHONE_COLUMNS : Math.max(5, Math.round(width / TILE_WIDTH))

export const boxColumnsOf = (width: number) => {
  const columns = columnsOf(width)
  return isPhone(width) ? columns : Math.ceil(BOX_WIDTH / (width / columns))
}

/** Whole tiles only, as square as they come, with the sign-in box on tiles of its own. */
export function gridOf({ width, height, boxHeight }: GridInput): Grid {
  const columns = columnsOf(width)
  const cellWidth = width / columns
  const rows = Math.max(1, Math.round(height / cellWidth))
  const cellHeight = height / rows
  const boxColumns = boxColumnsOf(width)
  const boxRows = Math.min(rows, Math.ceil((boxHeight - 1) / cellHeight))

  return {
    columns,
    rows,
    cellWidth,
    cellHeight,
    box: {
      column: isPhone(width) ? 0 : Math.max(0, columns - boxColumns - 1),
      row: isPhone(width) ? rows - boxRows : Math.ceil((rows - boxRows) / 2),
      columns: boxColumns,
      rows: boxRows,
    },
  }
}
