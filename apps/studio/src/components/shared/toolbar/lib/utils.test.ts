import { describe, expect, test } from 'bun:test'
import { chosenWords, labelsOf, segmentAfter } from './utils'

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

describe('what a filter says on its trigger', () => {
  const kinds = [
    { value: 'rule', label: 'Rules' },
    { value: 'lesson', label: 'Lessons' },
  ]

  test('the name of one, and how many more of several', () => {
    expect(chosenWords(labelsOf(kinds, []))).toBeNull()
    expect(chosenWords(labelsOf(kinds, ['lesson']))).toBe('Lessons')
    expect(chosenWords(labelsOf(kinds, ['lesson', 'rule']))).toBe('Lessons +1')
  })

  test('a choice from a link that the list does not hold still says its name', () => {
    expect(labelsOf(kinds, ['4.2.0'])).toEqual(['4.2.0'])
  })
})
