import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { buildMemoryContext, markMemoryUsed, memoryForFiles } from './memory'
import * as studio from './studio-client'
import type { MemoryNote } from './types'

const note = (overrides: Partial<MemoryNote> = {}): MemoryNote => ({
  id: crypto.randomUUID(),
  kind: 'context',
  body: 'Storefront pages are public and need no login.',
  paths: [],
  isRepositoryNote: true,
  rank: 0,
  ...overrides,
})

/** As long as studio lets one be, and scoped, which costs room too. */
const longRule = (at: number, over: Partial<MemoryNote> = {}) =>
  note({
    kind: 'rule',
    body: `Rule ${at}: `.padEnd(600, 'always check it '),
    paths: ['src/billing/**'],
    ...over,
  })

afterEach(() => mock.restore())

test('counts every note read, as many at a time as studio takes', () => {
  const told = spyOn(studio, 'postToStudio').mockResolvedValue(true)
  const ids = Array.from({ length: 130 }, (_, at) => `note-${at}`)
  markMemoryUsed(ids)
  markMemoryUsed([])
  const sent = told.mock.calls.map(([, body]) => (body as { ids: string[] }).ids)
  expect(sent.map((batch) => batch.length)).toEqual([100, 30])
  expect(sent.flat()).toEqual(ids)
})

describe('memoryForFiles', () => {
  test('keeps notes for everywhere and for touched folders only', () => {
    const everywhere = note()
    const billing = note({ kind: 'rule', paths: ['src/billing/**'] })
    const docs = note({ paths: ['docs/**', '*.md'] })
    expect(memoryForFiles([everywhere, billing, docs], ['src/web/app.tsx'])).toEqual([everywhere])
    expect(memoryForFiles([everywhere, billing, docs], ['src/billing/cents.ts'])).toEqual([
      everywhere,
      billing,
    ])
    expect(memoryForFiles([docs], ['README.md'])).toEqual([docs])
  })

  test('treats a catch-all glob like no scope', () => {
    const all = note({ paths: ['**'] })
    expect(memoryForFiles([all], ['anything/at/all.ts'])).toEqual([all])
  })
})

describe('buildMemoryContext', () => {
  test('is empty without notes', () => {
    expect(buildMemoryContext([])).toEqual({
      text: '',
      noteIds: [],
      applied: [],
      skipped: [],
      skippedIds: [],
    })
  })

  test('groups notes by kind, rules first, with their scope', () => {
    const rule = note({ kind: 'rule', body: 'Money is integer cents.', paths: ['src/billing/**'] })
    const quiet = note({ kind: 'dont_flag', body: 'Apple Wallet scales icons.' })
    const { text, noteIds } = buildMemoryContext([quiet, rule])
    expect(text.indexOf('### Rules')).toBeLessThan(text.indexOf('### Do not flag'))
    expect(text).toContain('- (in src/billing/**) Money is integer cents.')
    expect(text).toContain('- Apple Wallet scales icons.')
    expect(noteIds).toEqual([rule.id, quiet.id])
  })

  test('never lets ranked notes push out a rule', () => {
    const rules = Array.from({ length: 3 }, (_, at) => note({ kind: 'rule', body: `Rule ${at}.` }))
    const noise = Array.from({ length: 200 }, (_, at) =>
      note({ body: `A long context note number ${at} `.repeat(4), rank: 1 }),
    )
    const { text, noteIds, skippedIds } = buildMemoryContext([...noise, ...rules])
    for (const rule of rules) expect(noteIds).toContain(rule.id)
    expect(noteIds.length + skippedIds.length).toBe(203)
    expect(text.length).toBeLessThan(4_000)
  })

  test('a dozen rules of the longest kind all reach the reviewer', () => {
    const rules = Array.from({ length: 12 }, (_, at) => longRule(at))
    const { noteIds, skipped } = buildMemoryContext(rules)
    expect(noteIds).toHaveLength(12)
    expect(skipped).toEqual([])
  })

  test('past the room for rules, the ones closest to the change go and the rest are named', () => {
    const rules = Array.from({ length: 30 }, (_, at) => longRule(at, { rank: at }))
    const brief = note({ kind: 'rule', body: 'Money is integer cents.', rank: 0 })
    const memory = buildMemoryContext([brief, ...rules])
    const read = memory.applied.map(({ body }) => body)
    expect(read[0]).toBe(rules.at(-1)?.body ?? '')
    expect(read).toContain(brief.body)
    expect(memory.skipped.length).toBeGreaterThan(0)
    expect(memory.skipped[0]).toEqual({ kind: 'rule', body: rules[30 - read.length]?.body ?? '' })
    expect([...memory.noteIds, ...memory.skippedIds].toSorted()).toEqual(
      [brief, ...rules].map(({ id }) => id).toSorted(),
    )
  })

  test('prefers the best match, then the narrowest scope', () => {
    const org = note({ body: 'Org-wide note.', isRepositoryNote: false })
    const folder = note({ body: 'Folder note.', paths: ['src/**'] })
    const matched = note({ body: 'Matched note.', isRepositoryNote: false, rank: 0.4 })
    const { noteIds } = buildMemoryContext([org, folder, matched])
    expect(noteIds).toEqual([matched.id, folder.id, org.id])
  })
})
