import { afterEach, describe, expect, test } from 'bun:test'
import type { MouseEvent } from 'react'
import { isPickingText, lineOf } from './utils'

const inside = {}
const original = globalThis.getSelection

function select(text: string, anchorNode: object = inside) {
  globalThis.getSelection = () => ({ anchorNode, toString: () => text }) as unknown as Selection
}

const click = (detail = 1) =>
  ({
    detail,
    currentTarget: { contains: (node: unknown) => node === inside },
  }) as unknown as MouseEvent<HTMLElement>

afterEach(() => {
  globalThis.getSelection = original
})

describe('a click on a row that holds text', () => {
  test('is not a press when it ends a drag over the text of that row', () => {
    select('req_9f')
    expect(isPickingText(click())).toBe(true)
  })

  test('is a press when nothing is picked, or something elsewhere is', () => {
    select('')
    expect(isPickingText(click())).toBe(false)
    select('req_9f', {})
    expect(isPickingText(click())).toBe(false)
  })

  test('is a press when a key made it, whatever is still picked', () => {
    select('req_9f')
    expect(isPickingText(click(0))).toBe(false)
  })
})

test('a copied row is one line: what it shows as text, without drawings or hidden cells', () => {
  const cell = (innerText: string, boxes = 1) => ({ innerText, getClientRects: () => Array(boxes) })
  const sparkline = { getClientRects: () => Array(1) }
  const cells = [cell('140 lines'), sparkline, cell('gateway', 0), cell(' '), cell('a\n  b')]
  expect(lineOf(cells as unknown as Element[])).toBe('140 lines a b')
})
