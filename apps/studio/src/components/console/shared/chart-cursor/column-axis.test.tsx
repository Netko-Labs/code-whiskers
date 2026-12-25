import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ColumnAxis } from './column-axis'

const DAYS = ['Dec 22', 'Dec 23', 'Dec 24']

const axis = (active: number | null) =>
  renderToStaticMarkup(
    <ColumnAxis
      label="Day"
      count={DAYS.length}
      active={active}
      move={() => {}}
      describe={(column) => DAYS[column]}
    >
      {null}
    </ColumnAxis>,
  )

test('the axis says the column being read, and the newest one while none is', () => {
  expect(axis(0)).toContain('aria-valuenow="0" aria-valuetext="Dec 22"')
  expect(axis(null)).toContain('aria-valuenow="2" aria-valuetext="Dec 24"')
})
