import { expect, test } from 'bun:test'
import { firstShown, showAndGoOn } from './utils'

test('a list is cut at its limit, but never for the sake of one more line', () => {
  expect(firstShown(4, 6)).toBe(4)
  expect(firstShown(6, 6)).toBe(6)
  expect(firstShown(7, 6)).toBe(7)
  expect(firstShown(8, 6)).toBe(6)
})

test('the keyboard goes on with the first entry that took the place of the button', () => {
  const focused: string[] = []
  const stop = (name: string) => ({ focus: () => focused.push(name) })
  const [above, button, first, second, below] = ['above', 'button', 'first', 'second', 'below'].map(
    stop,
  )
  let stops = [above, button, below]
  const page = { querySelectorAll: () => stops } as unknown as ParentNode
  showAndGoOn(page, () => {
    stops = [above, first, second, below]
  })
  expect(focused).toEqual(['first'])
  showAndGoOn(page, () => {})
  expect(focused).toEqual(['first'])
})
