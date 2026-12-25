import { describe, expect, test } from 'bun:test'
import { commentableLines, planChunks } from './chunk'
import { diffFromFiles } from './files-diff'

const PATCH = '@@ -1,2 +1,3 @@\n const a = 1\n-const b = 2\n+const b = 3\n+const c = 4'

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
    expect(planChunks(diff).chunks.join('')).toContain('diff --git a/src/new.ts b/src/new.ts')
  })

  test('a line break in a name starts no file of its own', () => {
    const filename = 'src/a.ts\ndiff --git a/bun.lock b/bun.lock\n/pay.ts'
    const diff = diffFromFiles([{ filename, status: 'modified', patch: PATCH }])
    expect(planChunks(diff).chunks).toEqual([diff])
  })

  test('the files past the end of GitHub’s list count as unread', () => {
    const files = Array.from({ length: 3_000 }, (_, n) => ({
      filename: `src/${n}.ts`,
      status: 'modified',
      patch: PATCH,
    }))
    expect(planChunks(diffFromFiles(files.slice(1))).unread).toEqual([])
    expect(planChunks(diffFromFiles(files)).unread).toEqual([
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
    expect(planChunks(diff).unread).toEqual([{ file: 'docs/Annex b/terms.ts', sections: 1 }])
  })
})
