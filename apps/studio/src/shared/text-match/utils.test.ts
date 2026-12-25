import { describe, expect, test } from 'bun:test'
import { matchOf } from './utils'

describe('matchOf', () => {
  const rank = (query: string, ...entries: string[][]) =>
    entries
      .map((words) => ({ name: words[0], fit: matchOf(query, words) }))
      .filter(({ fit }) => fit > 0)
      .sort((a, b) => b.fit - a.fit)
      .map(({ name }) => name)

  test('what is called that comes before what only mentions it', () => {
    expect(
      rank('alerts', ['New alert rule', '', 'alerts'], ['Issues', '', 'prs'], ['Alerts', '']),
    ).toEqual(['Alerts', 'New alert rule'])
  })

  test('of what the server found, a word that begins so comes before one that hides it', () => {
    const found = (title: string) => [title, 'checkout-api', 'tax']
    expect(
      rank('tax', found('SyntaxError: JSON Parse error'), found('Timed out (tax-service)')),
    ).toEqual(['Timed out (tax-service)', 'SyntaxError: JSON Parse error'])
  })

  test('every word typed has to be there, in any order', () => {
    expect(rank('rule new', ['New alert rule'], ['New project'])).toEqual(['New alert rule'])
  })

  test('letters that merely turn up in that order are no match', () => {
    expect(rank('tax', ['Toggle the sidebar', 'explain'])).toEqual([])
  })

  test('before anything is typed everything is on offer', () => {
    expect(matchOf('  ', ['Issues'])).toBe(1)
  })
})
