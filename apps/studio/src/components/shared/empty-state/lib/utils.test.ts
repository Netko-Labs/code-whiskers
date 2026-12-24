import { expect, test } from 'bun:test'
import { noMatchText } from './utils'

test('no matches says what was asked for, not only that nothing came', () => {
  const release = { noun: 'release', query: '', isFiltered: false }
  expect(noMatchText({ ...release, query: ' 4.2 ' })).toBe('No release matches “4.2”.')
  expect(noMatchText({ ...release, isFiltered: true })).toBe('No release fits these filters.')
  expect(noMatchText({ ...release, query: '4.2', isFiltered: true })).toBe(
    'No release fits these filters and matches “4.2”.',
  )
})
