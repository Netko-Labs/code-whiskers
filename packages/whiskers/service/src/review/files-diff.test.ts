import { describe, expect, test } from 'bun:test'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { commentableLines, pathOf, planChunks, withPlainPaths } from './chunk'
import { diffFromFiles } from './files-diff'
import { buildFileManifest, groundFindings } from './grounding'

const PATCH = '@@ -1,2 +1,3 @@\n const a = 1\n-const b = 2\n+const b = 3\n+const c = 4'

/** What GitHub calls the file, and how git writes `b/` and that name in the headers of a diff. */
const STRANGE_NAMES = [
  ['a tab', 'src/a\tb.ts', String.raw`"b/src/a\tb.ts"`],
  ['a tab at its end', 'src/a.ts\t', String.raw`"b/src/a.ts\t"`],
  ['a tab and a letter git escapes', 'src/guía\tb.ts', String.raw`"b/src/gu\303\255a\tb.ts"`],
  ['a tab and a space', 'src/a b\tc.ts', String.raw`"b/src/a b\tc.ts"`],
  ['quotes', 'src/say "hi".ts', String.raw`"b/src/say \"hi\".ts"`],
  ['a quote at its end', 'src/a.ts"', String.raw`"b/src/a.ts\""`],
  ['an apostrophe at its end', "src/a.ts'", "b/src/a.ts'"],
  ['a space at its end', 'src/a.ts ', 'b/src/a.ts '],
  ['a backslash', String.raw`src/a\tb.ts`, String.raw`"b/src/a\\tb.ts"`],
  ['a date', 'src/2026-01-02 10:11:12 +0000.ts', 'b/src/2026-01-02 10:11:12 +0000.ts'],
] as const

/** As git prints it: a name with a space in it ends with a tab on the lines of the two sides. */
function gitDiff(side: string): string {
  const old = side.replace('b/', 'a/')
  const end = side.includes(' ') ? '\t' : ''
  return `diff --git ${old} ${side}\nindex 111..222 100644\n--- ${old}${end}\n+++ ${side}${end}\n${PATCH}\n`
}

const finding = (file: string): LlmFinding => ({
  file,
  line: 2,
  severity: 'high',
  category: 'bug',
  title: 'b is wrong',
  body: '',
  suggestion: null,
  evidence: 'const b = 3',
})

describe('diffFromFiles', () => {
  test('rebuilds a diff the line map and chunker read like the .diff format', () => {
    const diff = diffFromFiles([
      { filename: 'src/a.ts', status: 'modified', patch: PATCH },
      { filename: 'src/new.ts', status: 'added', patch: '@@ -0,0 +1 @@\n+export {}' },
      { filename: 'src/gone.ts', status: 'removed', patch: '@@ -1 +0,0 @@\n-export {}' },
    ])
    const lines = commentableLines(diff)
    expect([...(lines.get('src/a.ts') ?? [])]).toEqual([1, 2, 3])
    expect([...(lines.get('src/new.ts') ?? [])]).toEqual([1])
    expect(lines.has('src/gone.ts')).toBe(false)
    expect(planChunks(diff, []).chunks.join('')).toContain('diff --git a/src/new.ts b/src/new.ts')
  })

  test('a line break in a name starts no file of its own', () => {
    const filename = 'src/a.ts\ndiff --git a/bun.lock b/bun.lock\n/pay.ts'
    const diff = diffFromFiles([{ filename, status: 'modified', patch: PATCH }])
    expect(planChunks(diff, []).chunks).toEqual([diff])
  })

  test('the files past the end of GitHub’s list count as unread', () => {
    const files = Array.from({ length: 3_000 }, (_, n) => ({
      filename: `src/${n}.ts`,
      status: 'modified',
      patch: PATCH,
    }))
    expect(planChunks(diffFromFiles(files.slice(1)), []).unread).toEqual([])
    expect(planChunks(diffFromFiles(files), []).unread).toEqual([
      { file: 'files past the first 3,000', sections: 1 },
    ])
  })

  test('keeps renames and files GitHub sent no patch for', () => {
    const diff = diffFromFiles([
      { filename: 'src/b.ts', previousFilename: 'src/old.ts', status: 'renamed', patch: PATCH },
      { filename: 'assets/blob.bin', status: 'added' },
    ])
    expect(diff).toContain(
      'rename from src/old.ts\nrename to src/b.ts\n--- a/src/old.ts\n+++ b/src/b.ts',
    )
    expect([...(commentableLines(diff).get('src/b.ts') ?? [])]).toEqual([1, 2, 3])
    expect(diff).toContain('+++ b/assets/blob.bin\n[added; no patch')
  })

  test('a file without a patch has the name and the fate GitHub says it has', () => {
    const diff = diffFromFiles([
      { filename: 'docs/Annex b/terms.ts', status: 'modified', changes: 9_000 },
      { filename: 'src/gone.ts', status: 'removed', changes: 9_000 },
    ])
    expect([...commentableLines(diff).keys()]).toEqual(['docs/Annex b/terms.ts'])
    expect(planChunks(diff, []).unread).toEqual([{ file: 'docs/Annex b/terms.ts', sections: 1 }])
  })
})

describe.each(STRANGE_NAMES)('a file with %s in its name', (_, name, side) => {
  const diffs = [
    withPlainPaths(gitDiff(side)),
    diffFromFiles([{ filename: name, status: 'modified', patch: PATCH }]),
  ]

  test('has the name GitHub knows it by, whichever way its diff came', () => {
    for (const diff of diffs) {
      expect(pathOf(diff)).toBe(name)
      expect([...commentableLines(diff)]).toEqual([[name, new Set([1, 2, 3])]])
      expect(buildFileManifest(diff)).toContain(`\n- ${name} (+2 −1)\n`)
    }
  })

  test('keeps a finding about it, also when the model writes the name in its own way', () => {
    const asRead = [name, name.trim(), JSON.stringify(name).slice(1, -1), name.replace(/["']/g, '')]
    for (const diff of diffs) {
      const { kept } = groundFindings(asRead.map(finding), diff)
      expect(kept.map(({ file, line }) => [file, line])).toEqual(asRead.map(() => [name, 2]))
    }
  })
})

describe('a file with a line break in its name', () => {
  const written = String.raw`src/a\nb.ts`

  test('is reviewed under a name of one line, and GitHub is asked for no comment on it', () => {
    for (const diff of [
      withPlainPaths(gitDiff(`"b/${written}"`)),
      diffFromFiles([{ filename: 'src/a\nb.ts', status: 'modified', patch: PATCH }]),
    ]) {
      expect(planChunks(diff, [])).toEqual({ chunks: [diff], unread: [] })
      expect(buildFileManifest(diff)).toContain(`\n- ${written} (+2 −1)\n`)
      const { kept } = groundFindings([finding(written), finding('src/a\nb.ts')], diff)
      expect(kept.map(({ file }) => file)).toEqual([written, written])
      expect(commentableLines(diff).size).toBe(0)
    }
  })
})
