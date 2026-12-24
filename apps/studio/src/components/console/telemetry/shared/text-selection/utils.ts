import type { ClipboardEvent, MouseEvent } from 'react'

const ROWS = '[role="listitem"], li'

/** Dragging over text ends in a click as well; a row that is a button must not take it for a press. */
export function isPickingText(event: MouseEvent<HTMLElement>): boolean {
  // A key press clicks too, with no detail and no drag behind it.
  if (event.detail === 0) return false
  const selection = getSelection()
  return !!selection?.toString() && event.currentTarget.contains(selection.anchorNode)
}

/** The cells of a row on one line, the way a log file has them. */
export function lineOf(cells: Iterable<Element>): string {
  return (
    Array.from(cells)
      // A cell the layout hides would answer `innerText` all the same.
      .filter((cell) => cell.getClientRects().length > 0)
      .map((cell) =>
        'innerText' in cell ? String(cell.innerText).replace(/\s+/g, ' ').trim() : '',
      )
      .filter(Boolean)
      .join(' ')
  )
}

/** Whether text of the node is picked, not merely its edge: a triple click ends where the next begins. */
function isPicked(node: Node, picked: Range): boolean {
  if (!picked.intersectsNode(node)) return false
  const part = document.createRange()
  part.selectNodeContents(node)
  if (picked.compareBoundaryPoints(Range.START_TO_START, part) > 0) {
    part.setStart(picked.startContainer, picked.startOffset)
  }
  if (picked.compareBoundaryPoints(Range.END_TO_END, part) < 0) {
    part.setEnd(picked.endContainer, picked.endOffset)
  }
  return part.toString().trim() !== ''
}

/**
 * For `onCopy` on a list whose rows are one element each, with the cells in it. A browser copies a
 * grid one cell per line; several rows go out as one line each instead, whole. An open row holds
 * more than its line, so a selection with one stays as it is.
 */
export function copyRows(event: ClipboardEvent<HTMLElement>): void {
  const selection = getSelection()
  if (!selection?.rangeCount) return
  const picked = selection.getRangeAt(0)
  const rows = [...event.currentTarget.querySelectorAll(ROWS)].filter((row) =>
    isPicked(row, picked),
  )
  if (rows.length < 2 || rows.some((row) => row.childElementCount > 1)) return
  event.clipboardData.setData(
    'text/plain',
    rows.map((row) => lineOf(row.firstElementChild?.children ?? [])).join('\n'),
  )
  event.preventDefault()
}
