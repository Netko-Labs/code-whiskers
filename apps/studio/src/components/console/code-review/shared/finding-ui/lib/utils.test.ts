import { describe, expect, test } from 'bun:test'
import { finding, review } from '../../review-fixtures'
import { findingsAsOf } from '../../review-model'
import { decisionHint, factsOf, factWords, suggestionParts } from './utils'

test('a finding says since when it is open only once an earlier round could have had it', () => {
  const inRound = (round: number, sinceRound: number) =>
    factWords({
      finding: finding('a', 'The retry charges twice', { sinceRound }),
      status: 'open',
      isDismissed: false,
      reportedBy: review('a', 1, { round }),
      settledBy: null,
    })
  expect(inRound(1, 1)).toBe('high\u00a0· bug')
  expect(inRound(3, 1)).toBe('high\u00a0· bug\u00a0· since round 1')
  expect(inRound(3, 3)).toBe('high\u00a0· bug\u00a0· since round 3')
})

describe('a suggested fix', () => {
  test('in a sentence is read as words, also when it names code', () => {
    const sentences = [
      'Drop the slice.',
      'Move `round()` after the discount, so `total = 0` cannot happen.',
      'Return 422 when prices.get(sku) is undefined.',
      'validate the region before the lookup',
    ]
    for (const words of sentences) expect(suggestionParts(words)).toEqual({ words, code: null })
  })

  test('in code is something to copy, on one line or on several', () => {
    const snippets = [
      'where created_at >= $1 and created_at < $2',
      'const total = round(sum(items))',
      'Number(total).toFixed(2)',
      'if (!price) {\n  throw new UnknownSku(sku)\n}',
    ]
    for (const code of snippets) expect(suggestionParts(code)).toEqual({ words: null, code })
  })

  test('in a fence comes out of it, and keeps the words around it', () => {
    expect(suggestionParts('```ts\nretry(fn)\n```')).toEqual({ words: null, code: 'retry(fn)' })
    expect(suggestionParts('Retry it:\n```ts\nretry(fn)\n```')).toEqual({
      words: 'Retry it:',
      code: 'retry(fn)',
    })
  })

  test('of several snippets stays one text, in its own order', () => {
    const text = 'First:\n```\na()\n```\nthen:\n```\nb()\n```'
    expect(suggestionParts(text)).toEqual({ words: text, code: null })
  })

  test('can be missing', () => {
    expect(suggestionParts(null)).toEqual({ words: null, code: null })
    expect(suggestionParts('  ')).toEqual({ words: null, code: null })
  })
})

test('dismissing says that it frees the merge only where the finding held it', () => {
  const push = review('p1', 1)
  const hintOf = (severity: 'high' | 'low', isDismissed = false) => {
    const [entry] = findingsAsOf(
      [push],
      [finding('p1', 'A', { severity })],
      push,
      () => isDismissed,
    )
    return entry && decisionHint(entry)
  }
  expect(hintOf('high')).toContain('no longer holds the merge')
  expect(hintOf('low')).toBe('Whiskers stops raising it')
  expect(hintOf('high', true)).toBe('Whiskers may raise it again')
})

describe('what settles a finding', () => {
  const push = review('p1', 1)
  const read = (extra: Parameters<typeof finding>[2], isDismissed = false) => {
    const [entry] = findingsAsOf([push], [finding('p1', 'A', extra)], push, () => isDismissed)
    return entry ? factsOf(entry).map(({ label, text }) => `${label}: ${text}`) : []
  }

  test('names what the last push still lacked before what was asked at first', () => {
    const asked = { doneWhen: 'it rounds once', suggestion: 'Round at the end.' }
    expect(read({ ...asked, recheck: 'open', recheckReason: 'Lines still round.' })).toEqual([
      'Still missing: Lines still round.',
      'Done when: it rounds once',
      'Suggestion: Round at the end.',
    ])
    expect(read({ recheck: 'unchecked', recheckReason: 'The file was not read.' })).toEqual([
      'Not checked again: The file was not read.',
    ])
  })

  test('says nothing is missing from one that is no longer open', () => {
    expect(read({ recheck: 'open', recheckReason: 'Lines still round.' }, true)).toEqual([])
  })

  test('starts with who put it away and why, as far as anybody said', () => {
    const [entry] = findingsAsOf([push], [finding('p1', 'A')], push, () => true)
    if (!entry) throw new Error('No finding')
    const dismissal = 'ignored on GitHub by @ada: the region is fixed per deployment'
    expect(factsOf({ ...entry, dismissal })).toEqual([
      {
        label: 'Dismissed',
        text: 'Ignored on GitHub by @ada: the region is fixed per deployment',
      },
    ])
    expect(factsOf({ ...entry, dismissal: null })).toEqual([])
  })
})
