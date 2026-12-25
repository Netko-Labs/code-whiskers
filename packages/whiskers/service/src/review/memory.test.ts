import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import type { MemoryKind } from '../shared/bot'
import * as studio from '../shared/studio/studio-client'
import { buildMemoryContext, markMemoryUsed, memoryForFiles } from './memory'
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

  test.each([
    'app/[slug]/page.tsx',
    'app/(shop)/cart/[id]/page.tsx',
    'pages/[...all].vue',
    'src/{legacy}/a.ts',
    'src/routes/$issueId.tsx',
  ])('a note saved on %s applies to that file and not to its neighbours', (file) => {
    const saved = note({ kind: 'dont_flag', paths: [file] })
    expect(memoryForFiles([saved], ['README.md', file])).toEqual([saved])
    expect(memoryForFiles([saved], ['README.md', `${file}.bak`])).toEqual([])
  })

  test.each([
    'src/billing',
    'src/billing/',
    '/src/billing/**',
    './src/billing',
    'src/{billing,cart}',
  ])('a folder written as %s is everything in it', (folder) => {
    const saved = note({ kind: 'rule', paths: [folder] })
    expect(memoryForFiles([saved], ['README.md', 'src/billing/eu/vat.ts'])).toEqual([saved])
    expect(memoryForFiles([saved], ['src/billing.ts', 'src/billing-old/vat.ts'])).toEqual([])
  })

  test('a folder with brackets in its name is one too, and `src/*` stays what lies right in it', () => {
    const route = note({ paths: ['app/[slug]'] })
    const flat = note({ paths: ['src/*'] })
    expect(memoryForFiles([route, flat], ['app/[slug]/edit/page.tsx'])).toEqual([route])
    expect(memoryForFiles([route, flat], ['src/index.ts'])).toEqual([flat])
    expect(memoryForFiles([route, flat], ['src/billing/vat.ts'])).toEqual([])
  })

  test('a folder with brackets in its name takes a glob after it, sets and braces still work', () => {
    const route = note({ paths: ['app/[slug]/**'] })
    const both = note({ paths: ['app/{shop,blog}/[id]/*.tsx'] })
    const set = note({ paths: ['src/[ab].ts'] })
    const kept = (...files: string[]) => memoryForFiles([route, both, set], files)
    expect(kept('app/[slug]/edit/page.tsx')).toEqual([route])
    expect(kept('app/s/page.tsx')).toEqual([route])
    expect(kept('app/blog/[id]/page.tsx')).toEqual([both])
    expect(kept('src/b.ts')).toEqual([set])
    expect(kept('src/c.ts')).toEqual([])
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

  test('lessons that pile up on a file never crowd out what people asked not to flag', () => {
    const lessons = Array.from({ length: 14 }, (_, at) =>
      note({
        kind: 'lesson',
        body: `The one-time password is not tied to its owner, case ${at} `.padEnd(180, '.'),
        paths: ['src/auth/otp.ts'],
        rank: 0.5 - at / 100,
      }),
    )
    const quiet = note({ kind: 'dont_flag', body: 'Apple Wallet scales icons.' })
    const about = note({ kind: 'context', body: 'jobs/ runs on a cron.' })
    const memory = buildMemoryContext([...lessons, quiet, about])
    expect(memory.noteIds).toContain(quiet.id)
    expect(memory.noteIds).toContain(about.id)
    expect(memory.applied.filter(({ kind }) => kind === 'lesson')).toEqual(
      lessons.slice(0, 3).map(({ kind, body }) => ({ kind, body })),
    )
    expect(memory.skippedIds).toEqual(lessons.slice(3).map(({ id }) => id))
  })

  test('a kind that fills its room leaves the others theirs, however well its notes match', () => {
    const filling = (kind: MemoryKind) =>
      Array.from({ length: 30 }, (_, at) =>
        note({ kind, rank: 1, body: `${kind} ${at} `.padEnd(180, '.'), paths: [`src/${at}.ts`] }),
      )
    const quiet = Array.from({ length: 9 }, (_, at) =>
      note({ kind: 'dont_flag', body: `Quiet ${at} `.padEnd(600, '.') }),
    )
    const { applied } = buildMemoryContext([...filling('lesson'), ...filling('context'), ...quiet])
    const count = (kind: MemoryKind) => applied.filter((one) => one.kind === kind).length
    expect(count('dont_flag')).toBe(9)
    expect(count('lesson')).toBeWithin(5, 30)
    expect(count('context')).toBeWithin(5, 30)
  })

  test('three lessons a file, so one file does not take the room of the others', () => {
    const lesson = (path: string, at: number) =>
      note({ kind: 'lesson', body: `Lesson ${at} of ${path}.`, paths: [path] })
    const notes = ['src/a.ts', 'src/b.ts'].flatMap((path) =>
      Array.from({ length: 5 }, (_, at) => lesson(path, at)),
    )
    const everywhere = Array.from({ length: 5 }, (_, at) =>
      note({ kind: 'lesson', body: `Lesson ${at} for the whole repository.` }),
    )
    const { applied } = buildMemoryContext([...notes, ...everywhere])
    const about = (what: string) => applied.filter(({ body }) => body.includes(what)).length
    expect([about('src/a.ts'), about('src/b.ts'), about('whole repository')]).toEqual([3, 3, 5])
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
