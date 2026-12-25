import { expect, test } from 'bun:test'
import { onFirstClick } from './utils'

test('a double click acts once, and so does a key', () => {
  const acted: number[] = []
  const click = onFirstClick(({ detail }) => acted.push(detail))
  click({ detail: 1 })
  click({ detail: 2 })
  expect(acted).toEqual([1])
  click({ detail: 0 })
  expect(acted).toEqual([1, 0])
})
