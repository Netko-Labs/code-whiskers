import { expect, test } from 'bun:test'
import { endLinesOnDots } from '.'

test('no line starts with the dot between two facts', () => {
  expect(endLinesOnDots('Connected · 4 of 5 watched · 3 members')).toBe(
    'Connected\u00a0· 4 of 5 watched\u00a0· 3 members',
  )
})
