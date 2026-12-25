import { expect, test } from 'bun:test'
import { noMatchText, nothingMatches } from './utils'

test('no matches says what was asked for, not only that nothing came', () => {
  const release = { noun: 'release', query: '', isFiltered: false }
  expect(noMatchText({ ...release, query: ' 4.2 ' })).toBe('No release matches “4.2”.')
  expect(noMatchText({ ...release, isFiltered: true })).toBe('No release fits these filters.')
  expect(noMatchText({ ...release, query: '4.2', isFiltered: true })).toBe(
    'No release fits these filters and matches “4.2”.',
  )
})

test('a pasted stack trace is quoted by its beginning', () => {
  const trace = `TypeError: x is not a function\n${'    at render (basket.tsx:48:21)\n'.repeat(60)}`
  expect(nothingMatches(' 4.2 ')).toBe('Nothing matches “4.2”.')
  for (const said of [
    nothingMatches(trace),
    noMatchText({ noun: 'log line', query: trace, isFiltered: true }),
  ]) {
    expect(said).toContain('“TypeError: x is not a function')
    expect(said).toEndWith('…”.')
    expect(said.length).toBeLessThan(130)
  }
})
