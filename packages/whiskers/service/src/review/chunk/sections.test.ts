import { describe, expect, test } from 'bun:test'
import { commentableLines } from './lines'
import { filesIn, isDeletion, pathOf, readHunk, renderHunk, withPlainPaths } from './sections'

describe('hunks', () => {
  test('read and written again, they keep both sides’ numbers', () => {
    const hunk =
      '@@ -7,3 +9,4 @@ class Cart {\n total() {\n-    return 1\n+    return sum\n+    // done\n   }\n'
    const read = readHunk(hunk)
    expect(read?.lines.map((line) => [line.oldLine, line.newLine])).toEqual([
      [7, 9],
      [8, 10],
      [9, 10],
      [9, 11],
      [9, 12],
    ])
    expect(read && renderHunk(read)).toBe(hunk)
  })

  test('a side with no lines names the line before, as git does', () => {
    const created = '@@ -0,0 +1,2 @@\n+a\n+b\n'
    const removed = '@@ -4,2 +3,0 @@\n-a\n-b\n\\ No newline at end of file\n'
    for (const hunk of [created, removed]) {
      const read = readHunk(hunk)
      expect(read && renderHunk(read)).toBe(hunk)
    }
  })
})

test('a file that becomes a link is one file, though git deletes it and creates it', () => {
  const removed = '--- a/gen.ts\n+++ /dev/null\n@@ -1 +0,0 @@\n-old\n'
  const added = '--- /dev/null\n+++ b/gen.ts\n@@ -0,0 +1 @@\n+src/gen.ts\n'
  const link = [
    `diff --git a/gen.ts b/gen.ts\ndeleted file mode 100644\n${removed}`,
    `diff --git a/gen.ts b/gen.ts\nnew file mode 120000\n${added}`,
  ]
  expect(filesIn(link.join(''))).toEqual(['gen.ts'])
})

describe('names git quotes', () => {
  const diff = [
    'diff --git "a/docs/gu\\303\\255a.md" "b/docs/gu\\303\\255a.md"',
    '--- "a/docs/gu\\303\\255a.md"',
    '+++ "b/docs/gu\\303\\255a.md"',
    '@@ -1 +1 @@',
    '-say "a/\\303\\255"',
    '+say "b/\\303\\255"',
    '',
  ].join('\n')

  test('are written out in the header, and the code below stays as it is', () => {
    const plain = withPlainPaths(diff)
    expect(pathOf(plain)).toBe('docs/guía.md')
    expect([...commentableLines(plain).keys()]).toEqual(['docs/guía.md'])
    expect(plain).toEndWith('-say "a/\\303\\255"\n+say "b/\\303\\255"\n')
  })

  test('do not turn a file into a deleted one', () => {
    const name = 'a\\342\\200\\250deleted file mode 100644.ts'
    const plain = withPlainPaths(diff.replaceAll('docs/gu\\303\\255a.md', name))
    expect(pathOf(plain)).toBe('a\u2028deleted file mode 100644.ts')
    expect(isDeletion(plain)).toBe(false)
  })

  test('that cannot be written out keep the escapes, and still name the file', () => {
    const lineBreak = [
      'diff --git "a/src/a\\nb.ts" "b/src/a\\nb.ts"',
      '--- "a/src/a\\nb.ts"',
      '+++ "b/src/a\\nb.ts"',
      '@@ -1 +1 @@',
      '-a',
      '+b',
      '',
    ].join('\n')
    expect(withPlainPaths(lineBreak)).toBe(lineBreak)
    expect(pathOf(lineBreak)).toBe('src/a\\nb.ts')
    expect(pathOf('diff --git "a/a\\nb" "b/a\\nb"\nold mode 100644\nnew mode 100755\n')).toBe(
      'a\\nb',
    )
  })

  test('other diffs come back untouched', () => {
    const other = 'diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n-"a"\n+"b"\n'
    expect(withPlainPaths(other)).toBe(other)
  })
})
