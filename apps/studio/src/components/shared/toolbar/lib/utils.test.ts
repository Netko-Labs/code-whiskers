import { describe, expect, test } from 'bun:test'
import { segmentAfter } from './utils'

describe('segmentAfter', () => {
  test('goes round at both ends', () => {
    expect(segmentAfter('ArrowRight', 2, 3)).toBe(0)
    expect(segmentAfter('ArrowUp', 0, 3)).toBe(2)
  })

  test('leaves every other key to the page', () => {
    expect(segmentAfter('Enter', 1, 3)).toBe(-1)
    expect(segmentAfter('Tab', 1, 3)).toBe(-1)
  })
})
