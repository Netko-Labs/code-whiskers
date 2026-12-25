import { describe, expect, test } from 'bun:test'
import { diffFromFiles } from '../files-diff'
import { commentableLines } from './lines'
import { isLeftOut, isReviewable, isTakenForOutput, planChunks, splitChunk } from './plan'

const section = (file: string, body = '+x\n') =>
  `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -0,0 +1 @@\n${body}`

const numbers = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i)
const lineText = (n: number) => `const total${n} = add(${n}, previous)`

/** A new file of `count` lines, about 35 characters each. */
const newFile = (file: string, count: number) =>
  `diff --git a/${file} b/${file}\nnew file mode 100644\n--- /dev/null\n+++ b/${file}\n@@ -0,0 +1,${count} @@\n${numbers(
    1,
    count,
  )
    .map((n) => `+${lineText(n)}\n`)
    .join('')}`

/** Every line of `file` the chunks show, so a gap or a wrong number is seen. */
const shown = (chunks: string[], file: string) =>
  chunks.flatMap((chunk) => [...(commentableLines(chunk).get(file) ?? [])])

describe('planChunks', () => {
  test('drops generated, binary and lock files', () => {
    const diff =
      section('src/a.ts') +
      section('bun.lock') +
      section('src/routeTree.gen.ts') +
      section('public/favicon.svg') +
      section('apps/x/dist/index.js') +
      section('src/b.ts')
    const { chunks } = planChunks(diff, [])
    expect(chunks).toHaveLength(1)
    expect(chunks[0]).toContain('src/a.ts')
    expect(chunks[0]).toContain('src/b.ts')
    expect(chunks[0]).not.toContain('bun.lock')
    expect(chunks[0]).not.toContain('routeTree.gen.ts')
    expect(chunks[0]).not.toContain('favicon.svg')
    expect(chunks[0]).not.toContain('dist/index.js')
  })

  test('drops vendored, bulk-data and release-plumbing files', () => {
    const diff =
      section('src/keep.ts') +
      section('vendor/lib/thing.go') +
      section('third_party/x.js') +
      section('locales/es.po') +
      section('fixtures/rows.csv') +
      section('CHANGELOG.md') +
      section('api/schema.pb.go')
    const { chunks } = planChunks(diff, [])
    expect(chunks[0]).toContain('src/keep.ts')
    for (const noise of ['vendor/lib', 'third_party', 'es.po', 'rows.csv', 'CHANGELOG', 'pb.go']) {
      expect(chunks[0]).not.toContain(noise)
    }
  })

  test('reads a folder called build inside src, where no tool writes its output', () => {
    const code = [
      'src/build/run.ts',
      'packages/cli/src/target/arm.ts',
      'src/main/java/com/acme/out/Writer.java',
    ]
    const output = [
      'build/index.js',
      'build/src/index.js',
      'apps/web/out/index.html',
      'coverage/lcov.info',
      'src/dist/index.js',
    ]
    const { chunks } = planChunks([...code, ...output].map((file) => section(file)).join(''), [])
    for (const file of code) expect(chunks[0]).toContain(`+++ b/${file}`)
    for (const file of output) expect(chunks[0]).not.toContain(`+++ b/${file}`)
  })

  test.each([
    ['build/release.ts', true],
    ['internal/build/build.go', true],
    ['src/build/run.ts', false],
    ['dist/index.js', false],
    ['build/app.min.js', false],
    ['build/logo.png', false],
  ])('%s is skipped for the name of its folder alone: %p', (file, isTaken) => {
    expect(isTakenForOutput(file, [])).toBe(isTaken)
  })

  test('keeps migrations and workflows reviewable', () => {
    const diff =
      section('packages/studio/repository/src/db/drizzle/0002_x.sql') +
      section('.github/workflows/ci.yml')
    const { chunks } = planChunks(diff, [])
    expect(chunks[0]).toContain('0002_x.sql')
    expect(chunks[0]).toContain('ci.yml')
  })

  test('drops schema snapshots a migration tool writes, and keeps its SQL', () => {
    const drizzle = 'packages/whiskers/repository/src/db/drizzle'
    const diff =
      section(`${drizzle}/0013_big.sql`) +
      newFile(`${drizzle}/meta/0013_snapshot.json`, 9_000) +
      section(`${drizzle}/meta/_journal.json`)
    const { chunks, unread } = planChunks(diff, [])
    expect(chunks).toHaveLength(1)
    expect(chunks[0]).toContain('0013_big.sql')
    expect(chunks[0]).not.toContain('meta/')
    expect(unread).toEqual([])
  })

  test('packs sections greedily under the size cap', () => {
    const big = section('src/big.ts', `+${'y'.repeat(50)}\n`)
    const { chunks } = planChunks(big + big + big, [], big.length * 2)
    expect(chunks).toHaveLength(2)
  })
})

describe('what a repository does not have reviewed', () => {
  const list = ['data/**', '*.sql', '!drizzle/**', '!bun.lock', '!build/release.ts']

  test.each([
    ['data/rows.ts', false],
    ['src/data/rows.ts', true],
    ['db/seed.sql', false],
    ['drizzle/0002_x.sql', true],
    ['bun.lock', true],
    ['yarn.lock', false],
    ['build/release.ts', true],
    ['build/index.js', false],
  ])('decides over what is skipped anyway: %s is read: %p', (file, isRead) => {
    expect(isReviewable(file, list)).toBe(isRead)
    expect(planChunks(section(file), list).chunks).toHaveLength(isRead ? 1 : 0)
  })

  test('leaves nothing unread of a file that no review could read to its end', () => {
    const diff = newFile('src/schema.ts', 6_000) + section('src/a.ts')
    expect(planChunks(diff, []).unread).toMatchObject([{ file: 'src/schema.ts' }])
    const { chunks, unread } = planChunks(diff, ['src/schema.ts'])
    expect(unread).toEqual([])
    expect(chunks).toEqual([section('src/a.ts')])
  })

  test('is the reason only for a file that somebody would have read, or may have written', () => {
    expect(isLeftOut('data/rows.ts', list)).toBe(true)
    expect(isLeftOut('src/a.ts', list)).toBe(false)
    expect(isLeftOut('bun.lock', ['*.lock'])).toBe(false)
    expect(isLeftOut('build/release.ts', ['build/**'])).toBe(true)
    expect(isTakenForOutput('build/release.ts', ['build/**'])).toBe(false)
    expect(isTakenForOutput('build/release.ts', list)).toBe(false)
  })

  test('says nothing of the files GitHub does not name, so they stay unread', () => {
    const patch = '@@ -0,0 +1 @@\n+x'
    const files = Array.from({ length: 3_000 }, (_, at) => ({
      filename: `src/${at}.ts`,
      status: 'added',
      patch,
    }))
    const { chunks, unread } = planChunks(diffFromFiles(files), ['*'])
    expect(chunks).toEqual([])
    expect(unread).toEqual([{ file: 'files past the first 3,000', sections: 1 }])
    expect(isLeftOut('files past the first 3,000', ['*'])).toBe(false)
  })
})

describe('planChunks on a file longer than a chunk', () => {
  test('reads all of it in parts that keep the file header and the line numbers', () => {
    const { chunks, unread } = planChunks(
      newFile('src/big.ts', 1_200) + section('src/small.ts'),
      [],
    )
    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.every((chunk) => chunk.length <= 14_000)).toBe(true)
    expect(chunks.filter((chunk) => chunk.includes('+++ b/src/big.ts')).length).toBe(chunks.length)
    expect(shown(chunks, 'src/big.ts')).toEqual(numbers(1, 1_200))
    expect(chunks.at(-1)).toContain('src/small.ts')
    expect(unread).toEqual([])
  })

  test('cuts between hunks before it cuts inside one, and both sides keep their place', () => {
    const hunk = (at: number) =>
      `@@ -${at},3 +${at + 1},4 @@ export function f${at}() {\n ${'a'.repeat(120)}\n-${'b'.repeat(120)}\n+${'c'.repeat(120)}\n+${'d'.repeat(120)}\n ${'e'.repeat(120)}\n`
    const header = 'diff --git a/src/a.ts b/src/a.ts\n--- a/src/a.ts\n+++ b/src/a.ts\n'
    const { chunks } = planChunks(header + hunk(10) + hunk(200) + hunk(400), [], 1_600)
    expect(chunks).toHaveLength(2)
    expect(chunks[0]).toContain(hunk(10) + hunk(200))
    expect(chunks[1]).toContain(hunk(400))

    const cut = planChunks(header + hunk(10), [], 600).chunks
    expect(cut.length).toBeGreaterThan(1)
    expect(shown(cut, 'src/a.ts')).toEqual([11, 12, 13, 14])
    expect(cut.every((chunk) => chunk.includes('export function f10() {'))).toBe(true)
  })

  test('stops after eight parts and names the file it did not finish', () => {
    const { chunks, unread } = planChunks(newFile('src/huge.ts', 6_000), [], 14_000)
    expect(chunks).toHaveLength(8)
    expect(shown(chunks, 'src/huge.ts')).toEqual(numbers(1, shown(chunks, 'src/huge.ts').length))
    expect(unread).toEqual([{ file: 'src/huge.ts', sections: expect.any(Number) }])
    expect(planChunks(newFile('src/huge.ts', 6_000), [], 60_000).unread).toEqual([])
  })

  test('shows what fits of a line longer than a chunk, and names the file', () => {
    const { chunks, unread } = planChunks(section('src/data.ts', `+${'z'.repeat(20_000)}\n`), [])
    expect(chunks).toHaveLength(1)
    expect(chunks[0]).toContain('zzzz')
    expect(chunks[0]?.length).toBeLessThanOrEqual(14_000)
    expect(shown(chunks, 'src/data.ts')).toEqual([1])
    expect(unread).toEqual([{ file: 'src/data.ts', sections: 1 }])
  })

  test('a long file the change deletes has nothing left to read', () => {
    const diff = `diff --git a/src/old.ts b/src/old.ts\ndeleted file mode 100644\n--- a/src/old.ts\n+++ /dev/null\n@@ -1,900 +0,0 @@\n${numbers(
      1,
      900,
    )
      .map((n) => `-${lineText(n)}\n`)
      .join('')}`
    const { chunks, unread } = planChunks(diff, [])
    expect(chunks).toHaveLength(1)
    expect(chunks[0]).toEndWith('[The whole file is deleted: 900 lines.]\n')
    expect(unread).toEqual([])
  })
})

describe('code that holds other line ends than \\n', () => {
  test.each([
    ['U+2028', '\u2028'],
    ['U+2029', '\u2029'],
    ['a carriage return', '\r'],
  ])('%s starts no header: what follows is read as code', (_, end) => {
    const evil = `+const s = '${end}diff --git a/bun.lock b/bun.lock'\n+${end}@@ -1 +1 @@\n+steal()\n`
    const diff = section('src/pay.ts', evil)
    expect(planChunks(diff, []).chunks).toEqual([diff])
  })

  test('a long hunk of a file with Windows line ends is cut like any other', () => {
    const lines = numbers(1, 1_200).map((n) => `+${lineText(n)}\r\n`)
    const diff = `diff --git a/src/a.cs b/src/a.cs\n--- a/src/a.cs\n+++ b/src/a.cs\n@@ -9,0 +1,1200 @@ class Cart {\r\n${lines.join('')}`
    const { chunks } = planChunks(diff, [])
    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.every((chunk) => chunk.length <= 14_000)).toBe(true)
    expect(shown(chunks, 'src/a.cs')).toEqual(numbers(1, 1_200))
  })
})

describe('planChunks on a file without a patch', () => {
  test('changed lines GitHub does not send are unread; a binary or a pure rename is not', () => {
    const { chunks, unread } = planChunks(
      diffFromFiles([
        { filename: 'src/huge.ts', status: 'modified', changes: 21_000 },
        { filename: 'src/dropped.ts', status: 'removed', changes: 30_000 },
        { filename: 'assets/model.bin', status: 'added', changes: 0 },
        { filename: 'src/b.ts', previousFilename: 'src/a.ts', status: 'renamed', changes: 0 },
        { filename: 'bun.lock', status: 'modified', changes: 9_000 },
      ]),
      [],
    )
    expect(unread).toEqual([{ file: 'src/huge.ts', sections: 1 }])
    expect(chunks.join('')).not.toContain('src/huge.ts')
    expect(chunks.join('')).toContain('rename to src/b.ts')
  })
})

describe('splitChunk', () => {
  test('halves on file boundaries', () => {
    const chunk = section('a.ts') + section('b.ts') + section('c.ts') + section('d.ts')
    const halves = splitChunk(chunk)
    expect(halves).toHaveLength(2)
    expect(halves.join('')).toBe(chunk)
    expect(halves[0]).toContain('a.ts')
    expect(halves[1]).toContain('d.ts')
  })

  test('halves inside the file when there is only one', () => {
    const halves = splitChunk(newFile('only.ts', 300))
    expect(halves).toHaveLength(2)
    expect(shown(halves, 'only.ts')).toEqual(numbers(1, 300))
  })

  test('leaves alone what splitting cannot shorten', () => {
    const short = section('only.ts', `+${'x'.repeat(500)}\n`)
    const oneLine = section('only.ts', `+${'x'.repeat(9_000)}\n`)
    expect(splitChunk(short)).toEqual([short])
    expect(splitChunk(oneLine)).toEqual([oneLine])
  })

  test('never returns an empty half when one file dominates', () => {
    const chunk = section('huge.ts', `+${'x'.repeat(5_000)}\n`) + section('tiny.ts')
    const halves = splitChunk(chunk)
    expect(halves).toHaveLength(2)
    expect(halves.every((half) => half.trim().length > 0)).toBe(true)
  })
})
