import { useMemo, useState } from 'react'
import type { TracePartProps } from '../../../lib'
import type { WaterfallRow, WaterfallRows } from '../types'
import { hides, rowsOf, withRow } from '../utils'

/** Which lines are on screen. Closing the branch the selection is in selects the branch itself. */
export function useWaterfallRows({ trace, selection }: TracePartProps): WaterfallRows {
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set())
  const { current, picked, select } = selection
  const rows = useMemo(() => rowsOf(trace, toggled, picked), [trace, toggled, picked])

  return {
    rows,
    toggle: (row: WaterfallRow) => {
      setToggled((before) => withRow(before, row, !row.isOpen))
      if (!row.isOpen || !hides(row, current)) return
      select(row.kind === 'span' ? row.key : row.nodes[0]?.parent?.span.spanId)
    },
  }
}
